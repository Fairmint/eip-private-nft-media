import { Accordion, Code, List, ScrollArea, Text } from "@mantine/core";

import type { Demo } from "../useDemo.js";

/** Raw data on demand: the unlocked metadata and the step-by-step sharing trace. */
export function Details({ demo }: { demo: Demo }) {
  const { grant, privateMetadata, viewerRead } = demo;
  if (!privateMetadata && !grant) return null;
  // Item values carry the content's identity, so new content starts collapsed.
  return (
    <Accordion variant="contained" multiple>
      {privateMetadata && (
        <Accordion.Item value={`metadata ${privateMetadata.image}`}>
          <Accordion.Control>Private metadata</Accordion.Control>
          <Accordion.Panel>
            <Json value={privateMetadata} />
          </Accordion.Panel>
        </Accordion.Item>
      )}
      {grant && (
        <Accordion.Item value={`trace ${grant.delegation_token}`}>
          <Accordion.Control>Sharing trace</Accordion.Control>
          <Accordion.Panel>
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
                    {viewerRead.imageOpened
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
      )}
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
