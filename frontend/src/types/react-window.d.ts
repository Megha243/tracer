declare module "react-window" {
  import type { CSSProperties, ComponentType, ReactNode } from "react";

  export interface ListChildComponentProps<T = unknown> {
    index: number;
    style: CSSProperties;
    data: T;
  }

  export interface ListProps<T = unknown> {
    height: number;
    width: number | string;
    itemCount: number;
    itemSize: number | ((index: number) => number);
    itemData?: T;
    children: ComponentType<ListChildComponentProps<T>>;
    className?: string;
    style?: CSSProperties;
    overscanCount?: number;
  }

  export function List<T = unknown>(props: ListProps<T>): ReactNode;
  export function Grid(props: Record<string, unknown>): ReactNode;
  export function getScrollbarSize(): number;
}
