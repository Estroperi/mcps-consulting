"use client";

import * as React from "react";
import { CourseFeedback } from "./CourseFeedback";

interface Props {
  courseId: string;
  courseTitle: string;
}

/** Only renders the feedback module if the user is actually enrolled. */
export function CourseFeedbackGate({ courseId, courseTitle }: Props) {
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/learning/enroll?course_id=${encodeURIComponent(courseId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j?.ok && j.enrolled) setShow(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  if (!show) return null;
  return <CourseFeedback courseId={courseId} courseTitle={courseTitle} />;
}
