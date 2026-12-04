import {
  Anchor,
  Container,
  Group,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";

import { demoContractAddress } from "../../shared/demo-nft.js";
import { Details } from "./components/Details.js";
import { InfoTip } from "./components/InfoTip.js";
import { MediaCard } from "./components/MediaCard.js";
import { StatusButton } from "./components/StatusButton.js";
import { Steps } from "./components/Steps.js";
import { shortAddress } from "./lib/format.js";
import { useDemo } from "./useDemo.js";

export function App() {
  const demo = useDemo();
  const { privateMetadata, publicMetadata } = demo;

  return (
    <Container size="lg" py="md">
      <Stack gap="lg">
        <Group gap="xs" align="baseline">
          <Text fw={600}>Private NFT media</Text>
          <Text size="sm" c="dimmed">
            ERC-8291 demo
          </Text>
        </Group>

        <Stack gap="sm">
          <Group justify="flex-end" wrap="nowrap">
            <Text size="sm" fw={500} truncate visibleFrom="sm" mr="auto">
              {publicMetadata?.name}
            </Text>
            <StatusButton demo={demo} />
          </Group>
          <SimpleGrid cols={2} spacing="sm">
            <MediaCard
              title="Public preview"
              src={publicMetadata?.image}
              placeholder="No token"
            />
            <MediaCard
              title="Private image"
              src={privateMetadata?.image}
              placeholder="Locked"
              info={
                <InfoTip>
                  The public metadata only points here. The token owner opens it
                  by signing in (step 3).
                </InfoTip>
              }
            />
          </SimpleGrid>
        </Stack>

        <Steps demo={demo} />
        <Details demo={demo} />

        <Group justify="space-between" gap="xs">
          <Text size="xs" c="dimmed">
            Reference demo on Base Sepolia, contract{" "}
            <Anchor
              href={`https://sepolia.basescan.org/address/${demoContractAddress}`}
              target="_blank"
              inherit
            >
              {shortAddress(demoContractAddress)}
            </Anchor>
            .
          </Text>
          <Group gap="md">
            <Anchor
              href="https://github.com/ethereum/ERCs/pull/1801"
              target="_blank"
              size="xs"
            >
              Specification
            </Anchor>
            <Anchor
              href="https://github.com/Fairmint/eip-private-nft-media"
              target="_blank"
              size="xs"
            >
              Source
            </Anchor>
          </Group>
        </Group>
      </Stack>
    </Container>
  );
}
