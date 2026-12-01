'use client';
import { CourseEditorView } from '@/components/m2/course/CourseEditorView';

/** SCR40 trong khu quản trị. */
export default function View() {
  return <CourseEditorView segment={3} base="/quan-tri/noi-dung/khoa-hoc/" listHref="/quan-tri/noi-dung/khoa-hoc/" />;
}
