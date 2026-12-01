import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OpeningSession } from "@/components/OpeningSession";
import { OPENINGS, openingName } from "@/lib/training/drills";

const SIDES = { wit: "w", zwart: "b" } as const;

export function generateStaticParams() {
  return OPENINGS.flatMap((o) => Object.keys(SIDES).map((kant) => ({ id: o.id, kant })));
}

type Params = Promise<{ id: string; kant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, kant } = await params;
  const o = OPENINGS.find((x) => x.id === id);
  const side = SIDES[kant as keyof typeof SIDES];
  return { title: o && side ? `${openingName(o, side)} · Schaakcoach` : "Schaakcoach" };
}

export default async function Page({ params }: { params: Params }) {
  const { id, kant } = await params;
  const side = SIDES[kant as keyof typeof SIDES];
  if (!OPENINGS.some((o) => o.id === id) || !side) notFound();
  return <OpeningSession id={id} side={side} />;
}
