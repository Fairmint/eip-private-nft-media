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

  return (
    <Container size="lg" py="xl">
      <Text fw={600} mb="xl">
        Private NFT media{" "}
        <Text span c="dimmed" fw={400}>
          ERC-8291 demo
        </Text>
      </Text>

      <Stack gap="lg">
        <Stack gap="sm">
          <Group justify="flex-end">
            <StatusButton demo={demo} />
          </Group>
          <SimpleGrid cols={2} spacing="sm">
            <MediaCard
              title="Public preview"
              src={demo.publicMetadata?.image}
              placeholder="No token"
            />
            <MediaCard
              title="Private image"
              src={demo.privateMetadata?.image}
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
      </Stack>

      <Stack gap={4} mt={64}>
        <Text size="xs" c="dimmed" ta="center">
          Runs on Base Sepolia, contract{" "}
          <Anchor
            href={`https://sepolia.basescan.org/address/${demoContractAddress}`}
            target="_blank"
            inherit
          >
            {shortAddress(demoContractAddress)}
          </Anchor>
          .
        </Text>
        <Group gap="md" justify="center">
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
      </Stack>
    </Container>
  );
}
