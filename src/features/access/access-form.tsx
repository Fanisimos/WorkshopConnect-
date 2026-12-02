"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialFormState } from "@/lib/forms";

import { requestOrganiserAccess } from "./actions";

export function AccessRequestForm() {
  const [state, action] = useActionState(requestOrganiserAccess, initialFormState);
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <Field
        id="reason"
        label="Your role and the workshops you run"
        hint="For example: “Lecturer in Computing, I run the weekly SQL drop-in.”"
        errors={state.fieldErrors?.reason}
      >
        {(aria) => <Textarea {...aria} name="reason" rows={3} maxLength={500} required defaultValue={state.values?.reason} />}
      </Field>
      <SubmitButton pendingText="Sending…">Send request</SubmitButton>
    </form>
  );
}
