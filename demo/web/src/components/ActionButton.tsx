import { Button, Tooltip, type ButtonProps } from "@mantine/core";
import type { ReactNode } from "react";

import type { Action, Demo } from "../useDemo.js";

type Props = {
  action: Action;
  children: ReactNode;
  demo: Demo;
  /** Why the button cannot run yet; shown on hover, focus or tap. */
  reason?: string | undefined;
  variant?: ButtonProps["variant"];
};

/** A button that runs one demo action, or says why it cannot yet. */
export function ActionButton({
  action,
  children,
  demo,
  reason,
  variant = "filled",
}: Props) {
  const why =
    reason ??
    (demo.running && demo.running !== action
      ? "Wait for the current step."
      : undefined);
  return (
    <Tooltip
      label={why}
      disabled={!why}
      events={{ hover: true, focus: true, touch: true }}
    >
      <Button
        variant={variant}
        loading={demo.running === action}
        {...(why ? { "data-disabled": true } : {})}
        aria-disabled={Boolean(why)}
        onClick={() => {
          if (!why) demo.run(action);
        }}
      >
        {children}
      </Button>
    </Tooltip>
  );
}
