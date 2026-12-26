// Refine FineFoods (MIT) · see docs/finefoods.md and public/Refine-LICENSE.txt
import { BikeWhiteIcon } from "./BikeWhiteIcon";
import { statuses } from "../api";
import {
  BellOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
} from "@ant-design/icons";
import { Tag } from "antd";

type OrderStatusProps = {
  status: number;
};

export const OrderStatus: React.FC<OrderStatusProps> = ({ status }) => {
  let color;
  let icon;

  switch (status) {
    case 0:
      color = "orange";
      icon = <ClockCircleOutlined />;
      break;
    case 1:
      color = "cyan";
      icon = <BellOutlined />;
      break;
    case 2:
      color = "purple";
      icon = <ClockCircleOutlined />;
      break;
    case 3:
      color = "blue";
      icon = <BikeWhiteIcon />;
      break;
    case 4:
      color = "green";
      icon = <CheckCircleOutlined />;
      break;
    case 5:
      color = "red";
      icon = <CloseCircleOutlined />;
      break;
  }

  return (
    <Tag color={color} icon={icon}>
      {statuses[status]}
    </Tag>
  );
};
