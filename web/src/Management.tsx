import { Drawer } from "./finefoods/Drawer";
import { useOutletContext, useParams, Link, useNavigate } from "react-router";
import { List, Show } from "@refinedev/antd";
import { Button, Space, Result, Descriptions, Tag, Table, Flex } from "antd";
import { PlusOutlined, TeamOutlined, DownloadOutlined } from "@ant-design/icons";
import { Detail, Status, Route, type UI } from "./Forms";
import { Orders, Team, Lab } from "./Pages";
import { stamp, statuses, type Order } from "./api";

function exportOrders(ui: UI) {
  const rows = ui.s.orders.map((o) => [
    o.id,
    stamp(o.created),
    ui.m.names[o.from],
    ui.m.names[o.to],
    statuses[o.status],
    o.worker || "",
    o.trip || "",
    o.status === 4 ? o.fee / 100 : 0,
    o.archived ? "是" : "否",
  ]);
  const file = new Blob(
    [
      "\ufeff订单编号,下单时间,取件点,送达点,状态,人员编号,批次,费用,已归档\r\n" +
        rows.map((r) => r.join(",")).join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "智途-全部订单.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
export function History({ ui, orders }: { ui: UI; orders: Order[] }) {
  return (
    <Table<Order>
      size="small"
      rowKey="id"
      dataSource={orders.slice().reverse()}
      pagination={{ pageSize: 8, showSizeChanger: false }}
      scroll={{ x: 450 }}
    >
      <Table.Column<Order> title="订单" render={(_, o) => <Link to={"/orders/" + o.id}>#{o.id}</Link>} />
      <Table.Column<Order>
        title="取送地点"
        render={(_, o) => (
          <>
            <Route m={ui.m} o={o} />
            <small>{stamp(o.created)}</small>
          </>
        )}
      />
      <Table.Column<Order> title="状态" render={(_, o) => <Status o={o} />} />
    </Table>
  );
}
export default function Management({ section }: { section: string }) {
  const navigate = useNavigate();
  const ui = useOutletContext<UI>(),
    { id } = useParams();
  const { s, open } = ui;
  const o = s.orders.find((o) => o.id === Number(id));
  const w = s.workers.find((w) => w.id === Number(id));
  if (section === "orders" && id)
    return o ? (
      <Show
        title={"订单 #" + o.id}
        headerButtons={() => (
          <Space>
            {o.trip && o.status !== 5 ? <Link to={"/trips/" + o.trip}>查看批次 T{o.trip}</Link> : null}
            <Link to="/orders">订单列表</Link>
          </Space>
        )}
        contentProps={{
          style: { background: "transparent", border: 0, boxShadow: "none" },
          styles: { body: { padding: 0 } },
        }}
      >
        <div className="modal">
          <Detail ui={ui} o={o} />
        </div>
      </Show>
    ) : (
      <Result title="订单不存在" extra={<Link to="/orders">返回订单列表</Link>} />
    );
  if (section === "orders")
    return (
      <List
        title="订单管理"
        headerButtons={() => (
          <Space wrap>
            <Button icon={<DownloadOutlined />} onClick={() => exportOrders(ui)}>
              导出全部
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => open({ kind: "create" })}>
              新建订单
            </Button>
          </Space>
        )}
      >
        <Orders {...ui} />
      </List>
    );
  if (section === "lab")
    return (
      <List title="算法实验">
        <Lab {...ui} />
      </List>
    );
  const history = s.orders.filter((o) => o.worker === w?.id);
  return (
    <List
      title="工作人员"
      headerButtons={() => (
        <Space wrap>
          <Button
            disabled={s.workers.length >= 30}
            icon={<TeamOutlined />}
            onClick={() => open({ kind: "generate" })}
          >
            批量生成
          </Button>
          <Button
            disabled={s.workers.length >= 30}
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => open({ kind: "staff" })}
          >
            添加人员
          </Button>
        </Space>
      )}
    >
      <Team {...ui} />
      <Drawer
        open={!!id}
        title={w?.name || "工作人员不存在"}
        width={570}
        onClose={() => navigate("/couriers")}
        extra={<Link to="/couriers">返回列表</Link>}
      >
        {w && (
          <Flex vertical gap={20}>
            <Descriptions
              column={2}
              bordered
              size="small"
              items={[
                { label: "状态", children: <Tag>{w.status}</Tag> },
                { label: "容量", children: w.capacity + " 单" },
                { label: "已送达", children: history.filter((o) => o.status === 4).length + " 单" },
                { label: "速度", children: w.speed + " km/h" },
              ]}
            />
            <Button disabled={!!(w.reserved + w.carried)} onClick={() => open({ kind: "staff", id: w.id })}>
              编辑参数
            </Button>
            <b>配送记录</b>
            <History ui={ui} orders={history} />
          </Flex>
        )}
      </Drawer>
    </List>
  );
}
