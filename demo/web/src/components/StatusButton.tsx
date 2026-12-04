import {
  Anchor,
  Button,
  Divider,
  Drawer,
  Group,
  Loader,
  Stack,
  Text,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import type { ReactNode } from "react";

import { demoChain, demoContractAddress } from "../../../shared/demo-nft.js";
import type { Demo, Tone } from "../useDemo.js";

const toneColor: Record<Tone, string> = {
  idle: "gray",
  busy: "gray",
  ok: "teal",
  warning: "yellow",
  error: "red",
};

/** The page's one status element; it opens the activity log and full addresses. */
export function StatusButton({ demo }: { demo: Demo }) {
  const [opened, { open, close }] = useDisclosure(false);
  const latest = demo.log.at(-1);
  const tone = demo.running ? "busy" : (latest?.tone ?? "idle");

  return (
    <>
      <Button
        variant="light"
        color={toneColor[tone]}
        size="xs"
        radius="xl"
        maw="100%"
        leftSection={demo.running ? <Loader size={12} color="gray" /> : null}
        onClick={open}
      >
        <Text span inherit truncate>
          {latest?.text ?? "Ready"}
        </Text>
      </Button>
      <Drawer opened={opened} onClose={close} title="Activity" position="right">
        <Stack gap="md">
          <Field label="Wallet">
            <Text size="sm" ff="monospace" style={{ wordBreak: "break-all" }}>
              {demo.account ?? "Not connected"}
            </Text>
          </Field>
          <Field label={`Contract on ${demoChain.name}`}>
            <Anchor
              href={`https://sepolia.basescan.org/address/${demoContractAddress}`}
              target="_blank"
              size="sm"
              ff="monospace"
              style={{ wordBreak: "break-all" }}
            >
              {demoContractAddress}
            </Anchor>
          </Field>
          <Divider />
          {demo.log.length === 0 && (
            <Text size="sm" c="dimmed">
              Nothing yet.
            </Text>
          )}
          {[...demo.log].reverse().map((entry, index) => (
            <Group key={index} gap="sm" wrap="nowrap" align="baseline">
              <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                {entry.at.toLocaleTimeString()}
              </Text>
              <Text
                size="sm"
                c={entry.tone === "error" ? "red" : "inherit"}
                style={{ wordBreak: "break-word" }}
              >
                {entry.text}
              </Text>
            </Group>
          ))}
        </Stack>
      </Drawer>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      {children}
    </div>
  );
}
