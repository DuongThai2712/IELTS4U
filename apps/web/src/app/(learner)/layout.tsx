import { LearnerLayout } from '@/components/learner/LearnerLayout';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <LearnerLayout>{children}</LearnerLayout>;
}
