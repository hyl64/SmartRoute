// FineFoods header and title, adapted for the local operator and campus search.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Layout,
  Space,
  AutoComplete,
  Input,
  Grid,
  Row,
  Col,
  Avatar,
  Button,
  Typography,
  Dropdown,
  theme,
  type InputRef,
} from "antd";
import { SearchOutlined, DownOutlined } from "@ant-design/icons";
import { useStyles } from "./finefoods/headerStyles";
import { Logo } from "./finefoods/titleStyles";
import { IconMoon } from "./finefoods/icon-moon";
import { IconSun } from "./finefoods/icon-sun";
import { useConfigProvider } from "./context";
import { useCampus } from "./App";
import mark from "../mark.svg";
export const Title = ({ collapsed }: { collapsed: boolean }) => (
  <Logo>
    <Link to="/">
      <Space size={6}>
        <img src={mark} alt="智途" width={32} />
        {!collapsed && (
          <Typography.Text strong style={{ fontSize: 15, whiteSpace: "nowrap" }}>
            智途 SmartRoute
          </Typography.Text>
        )}
      </Space>
    </Link>
  </Logo>
);
export function Header() {
  const { s, m, open, down } = useCampus();
  const { mode, setMode } = useConfigProvider();
  const [value, V] = useState("");
  const navigate = useNavigate();
  const input = useRef<InputRef>(null);
  const { styles } = useStyles();
  const { token } = theme.useToken(),
    screens = Grid.useBreakpoint();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const q = value.replace("#", "").trim();
  const options = q
    ? [
        {
          label: "订单",
          options: s.orders
            .filter((o) => String(o.id).includes(q))
            .slice(-6)
            .reverse()
            .map((o) => ({
              value: "/orders/" + o.id,
              label: "#" + o.id + " · " + m.names[o.from] + " → " + m.names[o.to],
            })),
        },
        {
          label: "工作人员",
          options: s.workers
            .filter((w) => w.name.includes(q))
            .map((w) => ({ value: "/couriers/" + w.id, label: w.name })),
        },
        {
          label: "站点",
          options: m.names.flatMap((name, i) =>
            name.replaceAll(" ", "").includes(q.replaceAll(" ", ""))
              ? [{ value: (i < m.pickups ? "/pickups/" : "/destinations/") + i, label: name }]
              : [],
          ),
        },
      ].filter((g) => g.options.length)
    : [];
  return (
    <Layout.Header
      style={{ backgroundColor: token.colorBgElevated, padding: screens.sm ? "0 24px" : "0 12px 0 46px" }}
    >
      <Row align="middle" justify="space-between" wrap={false}>
        <Col xs={10} sm={11} md={12}>
          <AutoComplete
            style={{ width: "100%", maxWidth: 550 }}
            options={options}
            filterOption={false}
            value={value}
            onChange={V}
            onSelect={(path) => {
              V("");
              navigate(path);
            }}
          >
            <Input
              ref={input}
              size="large"
              placeholder={screens.sm ? "搜索订单、工作人员或站点" : "搜索"}
              suffix={<div className={styles.inputSuffix}>/</div>}
              prefix={<SearchOutlined className={styles.inputPrefix} />}
            />
          </AutoComplete>
        </Col>
        <Col>
          <Space size={screens.md ? 32 : 8} align="center">
            <Dropdown
              menu={{
                items: [
                  { key: "settings", label: "仿真与演示数据" },
                  { key: "lab", label: "算法实验" },
                ],
                onClick: ({ key }) => (key === "settings" ? open({ kind: "settings" }) : navigate("/lab")),
              }}
            >
              <Button>
                <Space>
                  <Typography.Text className={styles.languageSwitchText}>
                    {down ? "连接中断" : screens.md ? "奉贤校区" : "设置"}
                  </Typography.Text>
                  <DownOutlined className={styles.languageSwitchIcon} />
                </Space>
              </Button>
            </Dropdown>
            <Button
              aria-label="切换主题"
              className={styles.themeSwitch}
              type="text"
              icon={mode === "light" ? <IconMoon /> : <IconSun />}
              onClick={() => setMode(mode === "light" ? "dark" : "light")}
            />
            {screens.sm && (
              <Space size={screens.md ? 16 : 8} align="center">
                <Typography.Text ellipsis className={styles.userName}>
                  管理员
                </Typography.Text>
                <Avatar size="large" style={{ backgroundColor: token.colorPrimary }}>
                  管
                </Avatar>
              </Space>
            )}
          </Space>
        </Col>
      </Row>
    </Layout.Header>
  );
}
