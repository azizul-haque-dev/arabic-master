"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Pencil,
  XCircle,
  GraduationCap,
  Plus,
} from "lucide-react";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { ContentActionBar } from "@/components/shared/content-action-bar";
import { CurriculumSequenceList } from "@/components/shared/curriculum-sequence-list";
import { RejectionDialog } from "@/components/shared/rejection-dialog";
import { SectionFormDialog } from "@/components/features/sections/section-form-dialog";
import { LessonMetaDialog } from "@/components/features/lessons/lesson-meta-dialog";
import { Button } from "@/components/ui/button";
import {
  createLessonAction,
  reorderLessonsInSectionAction,
} from "@/actions/content/lesson-actions";
import {
  getSectionAction,
  updateSectionAction,
  updateSectionStatusAction,
} from "@/actions/content/section-actions";
import type {
  ContentStatus,
  LessonMetaFormValues,
  Section,
  SectionFormValues,
} from "@/lib/types/content";
import type { CourseOption } from "@/lib/sections/api";
import { useRole } from "@/lib/role-context";
import { refetchAfterSave } from "@/lib/content/refetch-after-save";

export function SectionDetailView({
  initialSection,
  courseOptions = [],
}: {
  initialSection: Section;
  courseOptions?: CourseOption[];
}) {
  const router = useRouter();
  const { role } = useRole();
  const [section, setSection] = useState<Section>(initialSection);
  const [editOpen, setEditOpen] = useState(false);
  const [createLessonOpen, setCreateLessonOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isReordering, setIsReordering] = useState(false);

  async function syncSection(savedSection: Section) {
    const refreshed = await refetchAfterSave(savedSection, () =>
      getSectionAction(section.id),
    );
    setSection({
      ...refreshed.data,
      course: refreshed.data.course ?? savedSection.course ?? section.course,
      courseTitle:
        refreshed.data.courseTitle ?? savedSection.courseTitle ?? section.courseTitle,
      lessons: refreshed.data.lessons ?? savedSection.lessons ?? section.lessons,
      lessonCount:
        refreshed.data.lessonCount ?? savedSection.lessonCount ?? section.lessonCount,
    });
    if (refreshed.refreshError) {
      setActionError(`Saved, but the latest section data could not be loaded: ${refreshed.refreshError}`);
    }
  }

  const courseTitle = useMemo(() => {
    if (section.course?.title) return section.course.title;
    if (section.courseTitle) return section.courseTitle;
    const found = courseOptions.find((c) => c.id === section.courseId);
    return found?.title ?? "Course";
  }, [section, courseOptions]);

  const lessons = useMemo(() => {
    return section.lessons?.slice().sort((a, b) => a.order - b.order) ?? [];
  }, [section.lessons]);

  async function moveLesson(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= lessons.length || isReordering) return;

    const next = [...lessons];
    [next[index], next[target]] = [next[target], next[index]];
    const updated = next.map((lesson, lessonIndex) => ({
      ...lesson,
      order: lessonIndex + 1,
    }));
    setSection((current) => ({ ...current, lessons: updated }));

    setIsReordering(true);
    setActionError(null);
    try {
      const res = await reorderLessonsInSectionAction(
        section.id,
        updated.map((lesson) => lesson.id),
      );
      if (!res.success) {
        setActionError(res.error);
        setSection((current) => ({ ...current, lessons }));
      } else {
        setSection((current) => ({ ...current, lessons: res.data }));
        router.refresh();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to reorder lessons.");
      setSection((current) => ({ ...current, lessons }));
    } finally {
      setIsReordering(false);
    }
  }

  async function handleSetStatus(status: ContentStatus, rejectionReason?: string) {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      const res = await updateSectionStatusAction(section.id, status, rejectionReason);
      if (res.success) {
        await syncSection({ ...section, ...res.data });
        router.refresh();
      } else {
        setActionError(res.error);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleSave(values: SectionFormValues) {
    setActionError(null);
    const res = await updateSectionAction(section.id, {
      title: values.title,
      description: values.description,
    });
    if (!res.success) {
      throw new Error(res.error);
    }
    await syncSection(res.data);
    router.refresh();
  }

  async function handleCreateLesson(values: LessonMetaFormValues) {
    setActionError(null);
    const res = await createLessonAction({
      ...values,
      sectionId: section.id,
    });
    if (!res.success) {
      if (res.fieldErrors && Object.keys(res.fieldErrors).length > 0) {
        const details = Object.entries(res.fieldErrors)
          .map(([field, errs]) => `${field}: ${errs.join(", ")}`)
          .join(" | ");
        throw new Error(details);
      }
      throw new Error(res.error);
    }
    router.push(`/admin/lessons/${res.data.id}`);
  }

  const itemCount = lessons.reduce((total, lesson) => total + lesson.itemCount, 0);
  const sequenceItems = lessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title,
    code: lesson.lessonKey,
    order: lesson.order,
    summary: `${lesson.itemCount} ${lesson.itemCount === 1 ? "item" : "items"}`,
    status: lesson.status,
    href: `/admin/lessons/${lesson.id}`,
  }));

  return (
    <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
      <nav
        className="flex min-w-0 items-center gap-2 text-sm text-[var(--color-text-muted)]"
        aria-label="Breadcrumb"
      >
        <Link
          href="/admin/courses"
          className="inline-flex min-h-11 items-center hover:text-[var(--color-text)]"
        >
          Courses
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Link
          href={`/admin/courses/${section.courseId}`}
          className="inline-flex min-h-11 min-w-0 max-w-[45%] items-center truncate hover:text-[var(--color-text)]"
        >
          {courseTitle}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span aria-current="page" className="truncate text-[var(--color-text-secondary)]">
          {section.sectionKey}
        </span>
      </nav>

      {actionError ? (
        <div
          role="alert"
          className="flex min-w-0 items-start justify-between gap-3 rounded-[var(--radius-default)] border border-[var(--color-error)]/20 bg-[var(--color-error-bg)] p-3.5 text-sm text-[var(--color-error-text)]"
        >
          <span className="min-w-0 break-words">{actionError}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setActionError(null)}
            className="shrink-0 text-xs"
          >
            Dismiss
          </Button>
        </div>
      ) : null}

      <header className="grid min-w-0 gap-6 border-b border-[var(--color-border)] pb-7 sm:grid-cols-[6rem_minmax(0,1fr)] xl:grid-cols-[6rem_minmax(0,1fr)_auto]">
        <div className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
          <span className="inline-flex h-14 min-w-14 items-center justify-center rounded-xl bg-[var(--color-primary-dark)] px-3 font-[var(--font-heading)] text-3xl font-bold leading-none tabular-nums text-white sm:h-16 sm:min-w-16 sm:text-4xl">
            {String(section.order).padStart(2, "0")}
          </span>
          <span className="text-sm font-medium text-[var(--color-text-secondary)]">
            Section order
          </span>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-[var(--color-text-secondary)]">
              {section.sectionKey}
            </span>
            <ContentStatusBadge status={section.status} />
          </div>
          <h1 className="mt-3 break-words font-[var(--font-heading)] text-3xl font-bold leading-tight tracking-tight text-[var(--color-text)] sm:text-4xl">
            {section.title}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--color-text-secondary)]">
            {section.description || "No section description added yet."}
          </p>
          <Link
            href={`/admin/courses/${section.courseId}`}
            className="mt-3 inline-flex min-h-11 max-w-full items-center gap-2 rounded-[var(--radius-default)] px-2 text-sm font-medium text-[var(--color-primary-dark)] hover:bg-[var(--color-primary-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
          >
            <span className="truncate">Part of {courseTitle}</span>
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--color-text-secondary)]">
            <span>
              <strong className="font-[var(--font-heading)] text-base font-bold tabular-nums text-[var(--color-primary-dark)]">
                {lessons.length}
              </strong>{" "}
              {lessons.length === 1 ? "lesson" : "lessons"}
            </span>
            <span
              className="hidden h-4 w-px bg-[var(--color-border-strong)] sm:inline-block"
              aria-hidden="true"
            />
            <span>
              <strong className="font-[var(--font-heading)] text-base font-bold tabular-nums text-[var(--color-primary-dark)]">
                {itemCount}
              </strong>{" "}
              {itemCount === 1 ? "learning item" : "learning items"}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 sm:flex-row xl:col-span-1 xl:flex-col">
          <Button
            onClick={() => setCreateLessonOpen(true)}
            className="min-h-11 w-full xl:min-w-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add lesson
          </Button>
          <Button
            variant="outline"
            onClick={() => setEditOpen(true)}
            className="min-h-11 w-full xl:min-w-40"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit section
          </Button>
        </div>
      </header>

      {section.status === "REJECTED" && section.rejectionReason ? (
        <div className="flex min-w-0 gap-2.5 border-l-2 border-[var(--color-error)] bg-[var(--color-error-bg)] p-4 text-sm text-[var(--color-error-text)]">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 break-words">
            <p className="font-medium">Reason for rejection</p>
            <p className="mt-0.5">{section.rejectionReason}</p>
          </div>
        </div>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-10">
        <main className="min-w-0">
          <section aria-labelledby="section-sequence-title">
            <div className="border-b border-[var(--color-border)] pb-5">
              <h2
                id="section-sequence-title"
                className="font-[var(--font-heading)] text-2xl font-bold text-[var(--color-text)]"
              >
                Lesson sequence
              </h2>
              <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">
                Ordered lessons and learning content in this section.
              </p>
            </div>

            {lessons.length === 0 ? (
              <div className="flex flex-col items-start gap-3 border-b border-[var(--color-border)] py-8 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <GraduationCap
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-[var(--color-text)]">
                      This section has no lessons yet
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
                      Create the first lesson to start building this sequence.
                    </p>
                  </div>
                </div>
                <Button
                  onClick={() => setCreateLessonOpen(true)}
                  className="min-h-11 shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add first lesson
                </Button>
              </div>
            ) : (
              <div className="pt-5">
                <CurriculumSequenceList
                  items={sequenceItems}
                  itemType="lesson"
                  isReordering={isReordering}
                  onMove={moveLesson}
                />
              </div>
            )}
          </section>
        </main>

        <aside className="flex min-w-0 flex-col xl:border-l xl:border-[var(--color-border)] xl:pl-8">
          <section className="border-t border-[var(--color-border)] pt-5 xl:border-t-0 xl:pt-0">
            <h2 className="font-[var(--font-heading)] text-lg font-semibold text-[var(--color-text)]">
              Review and publish
            </h2>
            <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
              Actions available to your current role.
            </p>
            <div className="mt-4">
              <ContentActionBar
                role={role}
                status={section.status}
                isStatusUpdating={isUpdatingStatus}
                onSaveDraft={
                  section.status === "DRAFT"
                    ? () => handleSetStatus("DRAFT")
                    : undefined
                }
                onSubmitForReview={() => handleSetStatus("IN_REVIEW")}
                onApprove={() => handleSetStatus("APPROVED")}
                onReject={() => setRejectOpen(true)}
                onPublish={() => handleSetStatus("PUBLISHED")}
              />
            </div>
          </section>

          <section className="mt-8 border-t border-[var(--color-border)] pt-5">
            <h2 className="font-[var(--font-heading)] text-lg font-semibold text-[var(--color-text)]">
              Section details
            </h2>
            <dl className="mt-1 divide-y divide-[var(--color-border)] text-sm">
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="text-[var(--color-text-muted)]">Created by</dt>
                <dd className="min-w-0 break-words text-right text-[var(--color-text-secondary)]">
                  {section.createdBy}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="shrink-0 text-[var(--color-text-muted)]">Last updated</dt>
                <dd className="text-right text-[var(--color-text-secondary)]">
                  {new Date(section.updatedAt).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="shrink-0 text-[var(--color-text-muted)]">Created at</dt>
                <dd className="text-right text-[var(--color-text-secondary)]">
                  {new Date(section.createdAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <SectionFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initialSection={section}
        courseOptions={courseOptions}
        onSave={handleSave}
      />

      <LessonMetaDialog
        open={createLessonOpen}
        onOpenChange={setCreateLessonOpen}
        fixedSectionId={section.id}
        sectionOptions={[
          {
            id: section.id,
            sectionKey: section.sectionKey,
            title: section.title,
            courseTitle,
          },
        ]}
        onSave={handleCreateLesson}
      />

      <RejectionDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        onSubmit={(reason) => handleSetStatus("REJECTED", reason)}
      />
    </div>
  );
}
