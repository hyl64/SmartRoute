// Refine FineFoods (MIT) · see docs/finefoods.md and public/Refine-LICENSE.txt
import { Card, Flex, Space, Typography } from "antd";
import type { PropsWithChildren } from "react";

export const CardWithContent = (
  props: PropsWithChildren<{
    icon?: React.ReactNode;
    title: string;
    extra?: React.ReactNode;
    bodyStyles?: React.CSSProperties;
  }>,
) => {
  return (
    <Card
      extra={props.extra}
      styles={{
        header: {
          backgroundColor: "#FAFAFA",
          padding: "16px",
        },
        body: {
          ...(props?.bodyStyles || {}),
        },
      }}
      title={
        <Space align="center" size={8}>
          {props.icon}
          <Typography.Text
            style={{
              fontWeight: 400,
            }}
          >
            {props.title}
          </Typography.Text>
        </Space>
      }
    >
      {props.children}
    </Card>
  );
};

export const CardWithPlot = (
  props: PropsWithChildren<{
    icon: React.ReactNode;
    title: string;
    rightSlot?: React.ReactNode;
    bodyStyles?: React.CSSProperties;
  }>,
) => {
  return (
    <Card
      styles={{
        header: {
          padding: "16px 16px 10px 16px",
          minHeight: "max-content",
          borderBottom: 0,
        },
        body: {
          padding: "24px 16px 24px 24px",
          ...(props?.bodyStyles || {}),
        },
      }}
      title={
        <Flex align="center" justify="space-between">
          <Flex gap={8}>
            {props.icon}
            <Typography.Text
              style={{
                fontWeight: 400,
              }}
            >
              {props.title}
            </Typography.Text>
          </Flex>
          {props?.rightSlot}
        </Flex>
      }
    >
      {props.children}
    </Card>
  );
};
