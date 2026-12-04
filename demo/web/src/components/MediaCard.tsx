import { Center, Group, Image, Paper, Text } from "@mantine/core";
import type { ReactNode } from "react";

type Props = {
  info?: ReactNode;
  placeholder: string;
  src: string | undefined;
  title: string;
};

/** One of the two hero images, or a quiet placeholder until it can be shown. */
export function MediaCard({ info, placeholder, src, title }: Props) {
  const height = { base: 150, sm: 300 };
  return (
    <Paper withBorder p="sm">
      <Group gap={4} mb="xs" mih={22} wrap="nowrap">
        <Text fw={500} size="sm">
          {title}
        </Text>
        {info}
      </Group>
      {src ? (
        <Image src={src} alt={title} h={height} fit="contain" />
      ) : (
        <Center h={height} bg="var(--mantine-color-default-hover)">
          <Text size="sm" c="dimmed">
            {placeholder}
          </Text>
        </Center>
      )}
    </Paper>
  );
}
