import {
  Button,
  Grid,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import type { ReactNode } from "react";
import { isAddressEqual } from "viem";

import { shortAddress } from "../lib/format.js";
import type { Demo } from "../useDemo.js";
import { ActionButton } from "./ActionButton.js";
import { InfoTip } from "./InfoTip.js";

/** The four steps: Connect, Token, Unlock, Share. */
export function Steps({ demo }: { demo: Demo }) {
  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 6, md: 2 }}>
        <ConnectStep demo={demo} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6, md: 3 }}>
        <TokenStep demo={demo} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6, md: 3 }}>
        <UnlockStep demo={demo} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6, md: 4 }}>
        <ShareStep demo={demo} />
      </Grid.Col>
    </Grid>
  );
}

function Step(props: {
  number: number;
  title: string;
  info?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper withBorder p="md" h="100%">
      <Group gap={6} mb="sm" mih={22} wrap="nowrap">
        <Text size="sm" c="dimmed">
          {props.number}
        </Text>
        <Text size="sm" fw={500}>
          {props.title}
        </Text>
        {props.info}
      </Group>
      <Stack gap="xs">{props.children}</Stack>
    </Paper>
  );
}

function ConnectStep({ demo }: { demo: Demo }) {
  return (
    <Step number={1} title="Connect wallet">
      {demo.account ? (
        <Text size="sm" ff="monospace">
          {shortAddress(demo.account)}
        </Text>
      ) : (
        <Group>
          <ActionButton action="connect" demo={demo}>
            Connect
          </ActionButton>
        </Group>
      )}
    </Step>
  );
}

function TokenStep({ demo }: { demo: Demo }) {
  const { heldTokens, tokenId } = demo;
  return (
    <Step
      number={2}
      title="Choose a token"
      info={
        <InfoTip>
          The tokens of the demo contract your wallet holds. Mint one if you
          have none; minting needs Base Sepolia test ETH.
        </InfoTip>
      }
    >
      <Select
        aria-label="Your tokens"
        placeholder={tokenPlaceholder(demo)}
        data={(heldTokens ?? []).map((id) => ({
          value: id,
          label: `Token ${id}`,
        }))}
        value={tokenId && heldTokens?.includes(tokenId) ? tokenId : null}
        disabled={!heldTokens?.length || Boolean(demo.running)}
        allowDeselect={false}
        onChange={(id) => {
          if (id) demo.selectToken(id);
        }}
      />
      <Group gap="xs">
        <ActionButton action="mint" demo={demo} variant="default">
          Mint new
        </ActionButton>
        {demo.heldTokensFailed && (
          <Button variant="default" onClick={demo.rereadHeldTokens}>
            Retry
          </Button>
        )}
      </Group>
    </Step>
  );
}

function tokenPlaceholder({ account, heldTokens, heldTokensFailed }: Demo) {
  if (!account) return "Connect to list yours";
  if (heldTokensFailed)
    return heldTokens?.length
      ? "Some tokens could not be read"
      : "Could not read your tokens";
  if (!heldTokens) return "Reading your tokens…";
  if (!heldTokens.length) return "You hold none yet";
  return "Choose a token";
}

function UnlockStep({ demo }: { demo: Demo }) {
  return (
    <Step
      number={3}
      title="Unlock (SIWE)"
      info={
        <InfoTip>
          Sign-In with Ethereum (SIWE): the owner signs one message and the
          server returns the private metadata and image. Anyone else gets HTTP
          401.
        </InfoTip>
      }
    >
      <Group>
        <ActionButton
          action="unlock"
          demo={demo}
          reason={demo.publicMetadata ? undefined : "Load a token first."}
        >
          Sign to unlock
        </ActionButton>
      </Group>
    </Step>
  );
}

function ShareStep({ demo }: { demo: Demo }) {
  const { account, grant, viewerRead } = demo;
  const viewerActive =
    grant && account ? isAddressEqual(account, grant.delegate) : false;

  return (
    <Step
      number={4}
      title="Share the JSON"
      info={
        <InfoTip>
          Delegation: the owner lets one other wallet read one JSON document.
          The viewer signs once, and that proof is bound to the JSON, so the
          private image stays locked.
        </InfoTip>
      }
    >
      <TextInput
        aria-label="Viewer address"
        placeholder="Viewer address (0x…)"
        autoComplete="off"
        value={demo.viewerInput}
        disabled={Boolean(demo.running)}
        onChange={(event) => demo.changeViewer(event.currentTarget.value)}
      />
      <Group gap="xs">
        <ActionButton action="grant" demo={demo} reason={grantReason(demo)}>
          Grant access
        </ActionButton>
        <ActionButton
          action="read"
          demo={demo}
          variant="default"
          reason={grant ? undefined : "Grant access first."}
        >
          Read as viewer
        </ActionButton>
      </Group>
      {grant && !viewerRead && !viewerActive && (
        <Text size="xs" c="dimmed">
          Switch wallet to {shortAddress(grant.delegate)}.
        </Text>
      )}
      {viewerRead && (
        <Stack gap={2}>
          <Text size="sm">JSON read with one signature</Text>
          <Text size="sm">
            Image {viewerRead.imageOpened ? "opened" : "locked"} (HTTP{" "}
            {viewerRead.imageStatus})
          </Text>
        </Stack>
      )}
    </Step>
  );
}

function grantReason({ publicMetadata, viewer }: Demo) {
  if (!publicMetadata) return "Load a token first.";
  if (!viewer) return "Enter the viewer's address.";
  return undefined;
}
