import { Accordion, Code, List, ScrollArea, Text } from "@mantine/core";

import type { Demo } from "../useDemo.js";

/** Raw data on demand: the unlocked metadata and the step-by-step sharing trace. */
export function Details({ demo }: { demo: Demo }) {
  const { grant, privateMetadata, viewerRead } = demo;
  return (
    <Accordion variant="contained" multiple>
      <Accordion.Item value="metadata">
        <Accordion.Control disabled={!privateMetadata}>
          Private metadata
        </Accordion.Control>
        <Accordion.Panel>
          {privateMetadata && <Json value={privateMetadata} />}
        </Accordion.Panel>
      </Accordion.Item>
      <Accordion.Item value="trace">
        <Accordion.Control disabled={!grant}>Sharing trace</Accordion.Control>
        <Accordion.Panel>
          {grant && (
            <List type="ordered" size="sm" spacing={4} mb="sm">
              <List.Item>
                Owner <Mono>{grant.owner}</Mono> granted{" "}
                <Mono>{grant.delegate}</Mono> access to{" "}
                <Mono>{grant.resource_uri}</Mono>
              </List.Item>
              <List.Item>
                The demo API issued a delegation token scoped to that exact URI,
                valid until {new Date(grant.expires_at).toLocaleString()}.
              </List.Item>
              {viewerRead && (
                <>
                  <List.Item>
                    The viewer <Mono>{viewerRead.viewer}</Mono> signed SIWE
                    once.
                  </List.Item>
                  <List.Item>
                    The same JSON-bound proof{" "}
                    {viewerRead.imageStatus < 400
                      ? "unexpectedly opened the private image"
                      : "was denied for the private image"}{" "}
                    (HTTP {viewerRead.imageStatus}).
                  </List.Item>
                  <List.Item>
                    The JSON document read succeeded with that proof and grant.
                  </List.Item>
                </>
              )}
            </List>
          )}
          {viewerRead && (
            <>
              <Text size="xs" c="dimmed" mb={4}>
                JSON response
              </Text>
              <Json value={viewerRead.json} />
            </>
          )}
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}

function Json({ value }: { value: unknown }) {
  return (
    <ScrollArea.Autosize mah={360}>
      <Code block style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
        {JSON.stringify(value, null, 2)}
      </Code>
    </ScrollArea.Autosize>
  );
}

function Mono({ children }: { children: string }) {
  return <Code style={{ wordBreak: "break-all" }}>{children}</Code>;
}
