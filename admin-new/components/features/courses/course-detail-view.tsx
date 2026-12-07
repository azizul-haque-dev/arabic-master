"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Pencil,
  Plus,
  XCircle,
  BookOpen,
} from "lucide-react";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { ContentActionBar } from "@/components/shared/content-action-bar";
import { CurriculumSequenceList } from "@/components/shared/curriculum-sequence-list";
import { RejectionDialog } from "@/components/shared/rejection-dialog";
import { CourseFormDialog } from "@/components/features/courses/course-form-dialog";
import { SectionFormDialog } from "@/components/features/sections/section-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getCourseAction,
  reorderCourseSectionsAction,
  updateCourseAction,
  updateCourseStatusAction,
} from "@/actions/content/course-actions";
import { createSectionAction } from "@/actions/content/section-actions";
import type {
  Course,
  CourseFormValues,
  ContentStatus,
  CourseSectionSummary,
  SectionFormValues,
} from "@/lib/types/content";
import { DIFFICULTY_LABEL } from "@/lib/types/content";
import { useRole } from "@/lib/role-context";
import { refetchAfterSave } from "@/lib/content/refetch-after-save";

export function CourseDetailView({ initialCourse }: { initialCourse: Course }) {
  const router = useRouter();
  const { role } = useRole();
  const [course, setCourse] = useState(initialCourse);
  const [sections, setSections] = useState<CourseSectionSummary[]>(
    initialCourse.sections?.slice().sort((a, b) => a.order - b.order) ?? [],
  );
  const [editOpen, setEditOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isReordering, setIsReordering] = useState(false);

  async function syncCourse(savedCourse: Course) {
    const refreshed = await refetchAfterSave(savedCourse, () =>
      getCourseAction(course.id),
    );
    const nextCourse = {
      ...refreshed.data,
      sections: refreshed.data.sections ?? savedCourse.sections,
    };
    setCourse(nextCourse);
    setSections(nextCourse.sections?.slice().sort((a, b) => a.order - b.order) ?? []);
    if (refreshed.refreshError) {
      setActionError(`Saved, but the latest course data could not be loaded: ${refreshed.refreshError}`);
    }
  }

  async function handleSetStatus(status: ContentStatus, rejectionReason?: string) {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      const res = await updateCourseStatusAction(course.id, status, rejectionReason);
      if (res.success) {
        await syncCourse({ ...course, ...res.data });
        router.refresh();
      } else {
        setActionError(res.error);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update course status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleEditSave(values: CourseFormValues) {
    setActionError(null);
    const res = await updateCourseAction(course.id, values);
    if (!res.success) {
      throw new Error(res.error);
    }
    await syncCourse({ ...course, ...res.data });
    router.refresh();
  }

  async function handleAddSection(values: SectionFormValues) {
    setActionError(null);
    const res = await createSectionAction({
      courseId: course.id,
      title: values.title,
      description: values.description,
    });
    if (!res.success) {
      throw new Error(res.error);
    }
    const newSummary: CourseSectionSummary = {
      id: res.data.id,
      sectionKey: res.data.sectionKey,
      courseId: res.data.courseId,
      title: res.data.title,
      description: res.data.description,
      order: res.data.order,
      status: res.data.status,
      rejectionReason: res.data.rejectionReason ?? null,
      createdById: null,
      createdAt: res.data.createdAt,
      updatedAt: res.data.updatedAt,
      lessonCount: 0,
    };
    await syncCourse({ ...course, sections: [...sections, newSummary] });
    router.refresh();
  }

  async function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sections.length || isReordering) return;

    const next = [...sections];
    [next[index], next[target]] = [next[target], next[index]];
    const updated = next.map((s, i) => ({ ...s, order: i + 1 }));
    setSections(updated);

    setIsReordering(true);
    setActionError(null);
    try {
      const res = await reorderCourseSectionsAction(
        course.id,
        updated.map((s) => s.id),
      );
      if (!res.success) {
        setActionError(res.error);
        // revert
        setSections(sections);
      } else {
        await syncCourse({ ...course, sections: updated });
        router.refresh();
      }
    } catch {
      setActionError("Failed to reorder sections.");
      setSections(sections);
    } finally {
      setIsReordering(false);
    }
  }

  const lessonCount = sections.reduce(
    (total, section) => total + (section.lessonCount ?? 0),
    0,
  );
  const sequenceItems = sections.map((section) => ({
    id: section.id,
    title: section.title,
    code: section.sectionKey,
    order: section.order,
    summary: `${section.lessonCount ?? 0} ${
      (section.lessonCount ?? 0) === 1 ? "lesson" : "lessons"
    }`,
    status: section.status,
    href: `/admin/sections/${section.id}`,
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
        <span aria-current="page" className="truncate text-[var(--color-text-secondary)]">
          {course.courseKey}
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

      <header className="grid min-w-0 gap-7 border-b border-[var(--color-border)] pb-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-primary-dark)]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Course
            </span>
            <span className="rounded border border-[var(--color-border)] px-2.5 py-1 text-sm text-[var(--color-text-secondary)]">
              {course.courseKey}
            </span>
          </div>
          <h1 className="mt-4 break-words font-[var(--font-heading)] text-3xl font-bold leading-tight tracking-tight text-[var(--color-text)] sm:text-4xl">
            {course.title}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--color-text-secondary)]">
            {course.description || "No course description added yet."}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:border-l lg:border-[var(--color-border)] lg:pl-8">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[var(--color-text-secondary)]">
              Review status
            </span>
            <ContentStatusBadge status={course.status} />
          </div>

          <div className="grid grid-cols-2 gap-5 border-y border-[var(--color-border)] py-4">
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">Sections</p>
              <p className="mt-1 font-[var(--font-heading)] text-3xl font-bold tabular-nums text-[var(--color-primary-dark)]">
                {sections.length}
              </p>
            </div>
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">Lessons</p>
              <p className="mt-1 font-[var(--font-heading)] text-3xl font-bold tabular-nums text-[var(--color-primary-dark)]">
                {lessonCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-[var(--color-neutral-bg)] text-[var(--color-neutral-text)]">
              {DIFFICULTY_LABEL[course.level]}
            </Badge>
            <Badge
              className={
                course.courseType === "PRO"
                  ? "bg-[var(--color-accent-light)] text-[var(--color-accent)]"
                  : "bg-[var(--color-success-bg)] text-[var(--color-success-text)]"
              }
            >
              {course.courseType === "PRO" ? "Pro access" : "Free access"}
            </Badge>
          </div>

          <Button
            variant="outline"
            onClick={() => setEditOpen(true)}
            className="min-h-11 w-full"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit course
          </Button>
        </div>
      </header>

      {course.status === "REJECTED" && course.rejectionReason ? (
        <div className="flex min-w-0 gap-2.5 border-l-2 border-[var(--color-error)] bg-[var(--color-error-bg)] p-4 text-sm text-[var(--color-error-text)]">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 break-words">
            <p className="font-medium">Reason for rejection</p>
            <p className="mt-0.5">{course.rejectionReason}</p>
          </div>
        </div>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-10">
        <main className="min-w-0">
          <section aria-labelledby="course-sequence-title">
            <div className="flex min-w-0 flex-col gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h2
                  id="course-sequence-title"
                  className="font-[var(--font-heading)] text-2xl font-bold text-[var(--color-text)]"
                >
                  Course sequence
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">
                  Sections appear in the order learners will study them.
                </p>
              </div>
              <Button
                onClick={() => setAddSectionOpen(true)}
                className="min-h-11 shrink-0 self-start sm:self-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add section
              </Button>
            </div>

            {sections.length === 0 ? (
              <div className="flex flex-col items-start gap-3 border-b border-[var(--color-border)] py-8 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <BookOpen
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-[var(--color-text)]">
                      This course has no sections yet
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
                      Add a section to begin arranging the learning path.
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => setAddSectionOpen(true)}
                  className="min-h-11 shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add first section
                </Button>
              </div>
            ) : (
              <div className="pt-5">
                <CurriculumSequenceList
                  items={sequenceItems}
                  itemType="section"
                  isReordering={isReordering}
                  onMove={moveSection}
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
                status={course.status}
                isStatusUpdating={isUpdatingStatus}
                onSaveDraft={() => handleSetStatus("DRAFT")}
                onSubmitForReview={() => handleSetStatus("IN_REVIEW")}
                onApprove={() => handleSetStatus("APPROVED")}
                onReject={() => setRejectOpen(true)}
                onPublish={() => handleSetStatus("PUBLISHED")}
              />
            </div>
          </section>

          <section className="mt-8 border-t border-[var(--color-border)] pt-5">
            <h2 className="font-[var(--font-heading)] text-lg font-semibold text-[var(--color-text)]">
              Course details
            </h2>
            <dl className="mt-2 divide-y divide-[var(--color-border)] text-sm">
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="text-[var(--color-text-muted)]">Created by</dt>
                <dd className="min-w-0 break-words text-right text-[var(--color-text-secondary)]">
                  {course.createdBy}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="shrink-0 text-[var(--color-text-muted)]">Last updated</dt>
                <dd className="text-right text-[var(--color-text-secondary)]">
                  {new Date(course.updatedAt).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt className="shrink-0 text-[var(--color-text-muted)]">Created at</dt>
                <dd className="text-right text-[var(--color-text-secondary)]">
                  {new Date(course.createdAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <CourseFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initialCourse={course}
        onSave={handleEditSave}
      />

      <SectionFormDialog
        open={addSectionOpen}
        onOpenChange={setAddSectionOpen}
        fixedCourseId={course.id}
        courseOptions={[{ id: course.id, courseKey: course.courseKey, title: course.title }]}
        onSave={handleAddSection}
      />

      <RejectionDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        onSubmit={(reason) => handleSetStatus("REJECTED", reason)}
      />
    </div>
  );
}