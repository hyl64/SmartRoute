// Refine FineFoods (MIT) · see docs/finefoods.md and public/Refine-LICENSE.txt
import type { FC } from "react";

import { Typography, theme } from "antd";

type PaginationTotalProps = {
  total: number;
  entityName: string;
};

export const PaginationTotal: FC<PaginationTotalProps> = ({ total, entityName }) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        marginLeft: "16px",
        marginRight: "auto",
      }}
    >
      <Typography.Text
        style={{
          color: token.colorTextSecondary,
        }}
      >
        {total}
      </Typography.Text>{" "}
      <Typography.Text
        style={{
          color: token.colorTextTertiary,
        }}
      >
        {entityName}
      </Typography.Text>
    </div>
  );
};
