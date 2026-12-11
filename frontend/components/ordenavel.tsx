"use client";

import { type ReactNode, useEffect, useRef } from "react";
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/**
 * Lista que dá pra reordenar arrastando.
 *
 * - No mouse, o arraste começa depois de mover 6px (assim um clique comum continua sendo clique).
 * - No toque, é preciso segurar um instante antes de arrastar, pra não atrapalhar a rolagem da página.
 * - Pelo teclado, continuam valendo os botões de seta de cada item.
 */
export function ListaOrdenavel({
  ids,
  onMover,
  layout = "lista",
  desabilitado = false,
  children,
}: {
  ids: (string | number)[];
  /** Chamado ao soltar: o item que estava em `de` vai pra posição `para` */
  onMover: (de: number, para: number) => void;
  layout?: "lista" | "grade";
  desabilitado?: boolean;
  children: ReactNode;
}) {
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } })
  );

  function aoSoltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const de = ids.indexOf(active.id);
    const para = ids.indexOf(over.id);
    if (de >= 0 && para >= 0) onMover(de, para);
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragStart={() => {
        // Um toque de vibração no celular pra avisar que o item "descolou"
        try {
          navigator.vibrate?.(12);
        } catch {}
      }}
      onDragEnd={aoSoltar}
    >
      <SortableContext
        items={ids}
        strategy={layout === "grade" ? rectSortingStrategy : verticalListSortingStrategy}
        disabled={desabilitado}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** Um item da lista: o próprio elemento inteiro serve de alça. */
export function ItemOrdenavel({
  id,
  as: Tag = "div",
  className = "",
  style,
  children,
}: {
  id: string | number;
  as?: "div" | "li";
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id });

  // Ao soltar, o navegador dispara um "clique" no item: sem isso, arrastar soltando em cima
  // da imagem abriria a ficha do Pokémon. O bloqueio dura só até o fim daquele evento.
  const acabouDeArrastar = useRef(false);
  useEffect(() => {
    if (isDragging) {
      acabouDeArrastar.current = true;
      return;
    }
    const t = setTimeout(() => {
      acabouDeArrastar.current = false;
    }, 0);
    return () => clearTimeout(t);
  }, [isDragging]);

  return (
    <Tag
      ref={setNodeRef}
      {...listeners}
      onClickCapture={(e: React.MouseEvent) => {
        if (acabouDeArrastar.current) {
          e.preventDefault();
          e.stopPropagation();
          acabouDeArrastar.current = false;
        }
      }}
      style={{
        ...style,
        transform: CSS.Translate.toString(transform),
        transition,
        // Sem o menu de "segurar" do celular e sem selecionar texto ao arrastar
        WebkitTouchCallout: "none",
      }}
      className={`${className} relative touch-manipulation select-none ${
        isDragging ? "z-20 cursor-grabbing shadow-[0_10px_24px_rgb(0_0_0/0.22)] ring-2 ring-lente" : "cursor-grab"
      }`}
    >
      {children}
    </Tag>
  );
}

/** Move um item de posição numa cópia da lista. */
export function mover<T>(lista: readonly T[], de: number, para: number): T[] {
  const copia = [...lista];
  const [item] = copia.splice(de, 1);
  copia.splice(para, 0, item);
  return copia;
}
