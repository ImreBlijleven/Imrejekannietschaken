import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonIntro } from "@/components/LessonIntro";
import { LESSONS, lessonFor } from "@/lib/training/lessons";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const lesson = lessonFor((await params).id);
  return { title: lesson ? `Les: ${lesson.title} · Schaakcoach` : "Schaakcoach" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!lessonFor(id)) notFound();
  return <LessonIntro id={id} />;
}
