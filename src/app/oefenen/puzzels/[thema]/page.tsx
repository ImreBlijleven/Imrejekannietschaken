import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ThemeSession } from "@/components/ThemeSession";
import { THEME_NAMES } from "@/lib/training/puzzles";

export function generateStaticParams() {
  return Object.keys(THEME_NAMES).map((thema) => ({ thema }));
}

export async function generateMetadata({ params }: { params: Promise<{ thema: string }> }): Promise<Metadata> {
  const name = THEME_NAMES[(await params).thema];
  return { title: name ? `${name} · Schaakcoach` : "Schaakcoach" };
}

export default async function Page({ params }: { params: Promise<{ thema: string }> }) {
  const { thema } = await params;
  if (!THEME_NAMES[thema]) notFound();
  return <ThemeSession theme={thema} />;
}
