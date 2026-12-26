// Refine FineFoods (MIT) · see docs/finefoods.md and public/Refine-LICENSE.txt
import { BikeWhiteIcon } from "./BikeWhiteIcon";
import { useConfigProvider } from "../context";
import { Tag, theme } from "antd";
import { CheckCircleOutlined, PoweroffOutlined } from "@ant-design/icons";

type Status = string;

type Props = {
  value?: Status;
};

export const CourierStatus = ({ value }: Props) => {
  const { token } = theme.useToken();
  const { mode } = useConfigProvider();

  const variant = {
    Available: {
      icon: <CheckCircleOutlined />,
      tagColor: "green",
      tagTextColor: {
        dark: token.colorSuccess,
        light: "#3C8618",
      },
    },
    Offline: {
      tagColor: "default",
      tagTextColor: {
        dark: token.colorTextTertiary,
        light: token.colorTextTertiary,
      },
      icon: <PoweroffOutlined />,
    },
    "On delivery": {
      tagColor: "blue",
      tagTextColor: {
        dark: token.blue7,
        light: token.blue5,
      },
      icon: <BikeWhiteIcon />,
    },
  };

  const valueText = value === "空闲" ? "Available" : value === "离线" ? "Offline" : "On delivery";
  const currentVariant = variant[valueText];
  const { tagColor, tagTextColor, icon } = currentVariant;

  return (
    <Tag
      color={tagColor}
      style={{
        color: tagTextColor[mode],
        marginInlineEnd: "0",
      }}
      icon={icon}
    >
      {value}
    </Tag>
  );
};
