/* 智途 · 单机 HTTP 服务。前端只提交业务数据，路网计算由独立 C 模块完成。 */
#define _POSIX_C_SOURCE 200809L
#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>

#define MAX_BODY (8 * 1024 * 1024)
#define MAX_HEADER 16384
#define MAX_CLIENTS 16
#define JSON "application/json; charset=utf-8"

int service_init(const char *file);
char *service_request(const char *url, const char *body, const char **status);
static pthread_mutex_t count_lock = PTHREAD_MUTEX_INITIALIZER;
static int clients, port, web_root;

typedef struct {
    char method[12], path[2048];
    char *body;
} Request;

static int send_all(int fd, const void *data, size_t len) {
    const char *p = data;
    while (len) {
        ssize_t n = send(fd, p, len, 0);
        if (n < 0 && errno == EINTR)
            continue;
        if (n <= 0)
            return -1;
        p += n;
        len -= (size_t)n;
    }
    return 0;
}

static int headers(int fd, const char *status, const char *type, size_t bytes) {
    char buf[512];
    int n = snprintf(buf, sizeof buf,
                     "HTTP/1.1 %s\r\nContent-Type: %s\r\nContent-Length: %zu\r\n"
                     "X-Content-Type-Options: nosniff\r\nX-Frame-Options: SAMEORIGIN\r\n"
                     "Cache-Control: no-store\r\nConnection: close\r\n\r\n",
                     status, type, bytes);
    return send_all(fd, buf, (size_t)n);
}

static void reply(int fd, const char *status, const char *data) {
    if (headers(fd, status, JSON, strlen(data)) == 0)
        send_all(fd, data, strlen(data));
}

static void error_reply(int fd, const char *status) {
    char msg[128];
    snprintf(msg, sizeof msg, "{\"ok\":false,\"error\":\"%s\"}", status);
    reply(fd, status, msg);
}

static int local_origin(const char *host, const char *origin) {
    char a[64], b[64], url[80];
    snprintf(a, sizeof a, "127.0.0.1:%d", port);
    snprintf(b, sizeof b, "localhost:%d", port);
    if (!host || (strcasecmp(host, a) && strcasecmp(host, b)))
        return 0;
    snprintf(url, sizeof url, "http://%s", host);
    return !origin || !strcasecmp(origin, url);
}

/* 一个连接只处理一个定长请求。拒绝过大的头部、含糊的长度和跨站写入。 */
static const char *read_request(int fd, Request *r) {
    char buf[MAX_HEADER + 1] = {0}, *end;
    size_t used = 0;
    while (!(end = strstr(buf, "\r\n\r\n"))) {
        if (used >= MAX_HEADER)
            return "431 Request Header Fields Too Large";
        ssize_t n = recv(fd, buf + used, MAX_HEADER - used, 0);
        if (n <= 0)
            return "400 Bad Request";
        used += (size_t)n;
    }
    *end = 0;
    char *save, *line = strtok_r(buf, "\r\n", &save);
    char ver[16];
    if (!line || sscanf(line, "%11s %2047s %15s", r->method, r->path, ver) != 3 ||
        strncmp(ver, "HTTP/1.", 7) || r->path[0] != '/')
        return "400 Bad Request";
    r->path[strcspn(r->path, "?")] = 0;
    char *host = NULL, *origin = NULL, *type = NULL;
    long len = -1;
    while ((line = strtok_r(NULL, "\r\n", &save))) {
        char *v = strchr(line, ':');
        if (!v)
            return "400 Bad Request";
        *v++ = 0;
        v += strspn(v, " \t");
        if (!strcasecmp(line, "Host")) {
            if (host)
                return "400 Bad Request";
            host = v;
        } else if (!strcasecmp(line, "Origin")) {
            if (origin)
                return "400 Bad Request";
            origin = v;
        } else if (!strcasecmp(line, "Content-Type"))
            type = v;
        else if (!strcasecmp(line, "Transfer-Encoding"))
            return "400 Bad Request";
        else if (!strcasecmp(line, "Content-Length")) {
            if (len != -1 || !*v || strspn(v, "0123456789") != strlen(v))
                return "400 Bad Request";
            len = strtol(v, NULL, 10);
            if (len > MAX_BODY)
                return "413 Content Too Large";
        }
    }
    if (!local_origin(host, origin))
        return "403 Forbidden";
    if (strcmp(r->method, "PUT") && strcmp(r->method, "POST"))
        return NULL;
    if (len < 0)
        return "411 Length Required";
    if (!type || strncasecmp(type, "application/json", 16) ||
        (type[16] && type[16] != ';' && type[16] != ' '))
        return "415 Unsupported Media Type";
    r->body = malloc((size_t)len + 1);
    if (!r->body)
        return "500 Internal Server Error";
    size_t got = used - (size_t)(end + 4 - buf);
    if (got > (size_t)len)
        got = (size_t)len;
    memcpy(r->body, end + 4, got);
    while (got < (size_t)len) {
        ssize_t n = recv(fd, r->body + got, (size_t)len - got, 0);
        if (n <= 0)
            return "400 Bad Request";
        got += (size_t)n;
    }
    r->body[len] = 0;
    return memchr(r->body, 0, (size_t)len) ? "400 Bad Request" : NULL;
}

static void api(int fd, const Request *r) {
    int get = !strcmp(r->method, "GET");
    if (get && !strcmp(r->path, "/api/health")) {
        reply(fd, "200 OK", "{\"ok\":true,\"storage\":\"sqlite\"}");
        return;
    }
    if (!get && strcmp(r->method, "POST")) {
        error_reply(fd, "405 Method Not Allowed");
        return;
    }
    const char *status;
    char *result = service_request(r->path, r->body, &status);
    if (result)
        reply(fd, status, result);
    else
        error_reply(fd, "500 Internal Server Error");
    free(result);
}

static const char *mime_type(const char *path) {
    static const char *types[][2] = {{".html", "text/html; charset=utf-8"},
                                     {".js", "text/javascript; charset=utf-8"},
                                     {".css", "text/css; charset=utf-8"},
                                     {".json", JSON},
                                     {".svg", "image/svg+xml"},
                                     {".png", "image/png"},
                                     {".webp", "image/webp"},
                                     {".jpg", "image/jpeg"},
                                     {".jpeg", "image/jpeg"},
                                     {".woff2", "font/woff2"},
                                     {".woff", "font/woff"},
                                     {".txt", "text/plain; charset=utf-8"},
                                     {".ttf", "font/ttf"},
                                     {".wasm", "application/wasm"},
                                     {".ico", "image/x-icon"}};
    const char *ext = strrchr(path, '.');
    if (ext)
        for (size_t i = 0; i < sizeof types / sizeof types[0]; i++)
            if (!strcasecmp(ext, types[i][0]))
                return types[i][1];
    return "application/octet-stream";
}

/* 只从 web 目录逐级打开普通文件。拒绝隐藏目录与符号链接。 */
static int open_web_file(char *path) {
    int file = dup(web_root);
    char *save, *part = strtok_r(path, "/", &save);
    while (file >= 0 && part) {
        int next = (*part == '.') ? -1 : openat(file, part, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
        close(file);
        file = next;
        part = strtok_r(NULL, "/", &save);
    }
    return file;
}

static void serve_file(int fd, Request *r) {
    int head = !strcmp(r->method, "HEAD");
    if (!head && strcmp(r->method, "GET")) {
        error_reply(fd, "405 Method Not Allowed");
        return;
    }
    // BrowserRouter deep links. Only extensionless application paths fall back to the shell.
    if (!strchr(r->path, '.'))
        strcpy(r->path, "/index.html");
    const char *mime = mime_type(r->path);
    int file = open_web_file(r->path);
    struct stat info;
    if (file < 0 || fstat(file, &info) || !S_ISREG(info.st_mode)) {
        error_reply(fd, "404 Not Found");
    } else if (!headers(fd, "200 OK", mime, (size_t)info.st_size) && !head) {
        char block[32768];
        ssize_t n;
        while ((n = read(file, block, sizeof block)) > 0)
            if (send_all(fd, block, (size_t)n))
                break;
    }
    if (file >= 0)
        close(file);
}

static void *serve(void *arg) {
    int fd = (int)(intptr_t)arg;
    struct timeval timeout = {10, 0};
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof timeout);
    setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &timeout, sizeof timeout);
    Request r = {0};
    const char *error = read_request(fd, &r);
    if (error)
        error_reply(fd, error);
    else if (!strncmp(r.path, "/api/", 5))
        api(fd, &r);
    else
        serve_file(fd, &r);
    free(r.body);
    close(fd);
    pthread_mutex_lock(&count_lock);
    clients--;
    pthread_mutex_unlock(&count_lock);
    return NULL;
}

int main(int argc, char **argv) {
    if (argc != 4) {
        fprintf(stderr, "用法: %s 端口 数据库路径 网页目录\n", argv[0]);
        return 1;
    }
    char *end;
    long n = strtol(argv[1], &end, 10);
    if (*end || n < 1024 || n > 65535) {
        fprintf(stderr, "端口应在 1024～65535 之间\n");
        return 1;
    }
    port = (int)n;
    web_root = open(argv[3], O_RDONLY | O_DIRECTORY);
    if (web_root < 0) {
        perror("网页目录");
        return 1;
    }
    if (!service_init(argv[2])) {
        fprintf(stderr, "数据库初始化失败: %s\n", argv[2]);
        return 1;
    }
    signal(SIGPIPE, SIG_IGN);
    int server = socket(AF_INET, SOCK_STREAM, 0), yes = 1;
    if (server < 0) {
        perror("socket");
        return 1;
    }
    setsockopt(server, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof yes);
    struct sockaddr_in addr = {0};
    addr.sin_family = AF_INET;
    addr.sin_port = htons((uint16_t)port);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (bind(server, (struct sockaddr *)&addr, sizeof addr) || listen(server, 32)) {
        perror("启动本地服务");
        return 1;
    }
    printf("智途服务已启动  http://127.0.0.1:%d/\n数据文件  %s\n按 Ctrl+C 停止\n", port, argv[2]);
    fflush(stdout);
    /* 浏览器会预先建立多个连接。限制并发数，避免空闲连接堵塞文件与 API 请求。 */
    for (;;) {
        int fd = accept(server, NULL, NULL);
        if (fd < 0) {
            if (errno == EINTR)
                continue;
            perror("accept");
            return 1;
        }
        pthread_t worker;
        pthread_mutex_lock(&count_lock);
        if (clients < MAX_CLIENTS && !pthread_create(&worker, NULL, serve, (void *)(intptr_t)fd)) {
            clients++;
            pthread_detach(worker);
        } else {
            error_reply(fd, "503 Service Unavailable");
            close(fd);
        }
        pthread_mutex_unlock(&count_lock);
    }
}
