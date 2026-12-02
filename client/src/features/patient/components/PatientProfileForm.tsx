import { useState, type FormEvent } from "react";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/FormField";
import { ProfilePictureControl } from "@/features/auth/components/ProfilePictureControl";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { EmailChangeControl } from "@/features/auth/components/EmailChangeControl";

export function PatientProfileForm({
  name,
  email,
  avatar,
  busy,
  onSave,
  onUploadAvatar,
  onRemoveAvatar,
}: {
  name: string;
  email: string;
  avatar?: string | null;
  busy: boolean;
  onSave: (name: string) => Promise<boolean>;
  onUploadAvatar: (file: File) => void;
  onRemoveAvatar: () => void;
}) {
  const [value, setValue] = useState(name);
  const [editing, setEditing] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await onSave(value)) setEditing(false);
  };

  const cancel = () => {
    setValue(name);
    setEditing(false);
  };

  return (
    <div className="grid gap-5 p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          <div className="grid content-start gap-1.5 rounded-lg bg-surface p-3.5">
            {editing ? (
              <TextField
                label="Full name"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                minLength={2}
                maxLength={100}
                autoFocus
                required
                fieldClassName="gap-1"
              />
            ) : (
              <>
                <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                  Full name
                </span>
                <div className="flex min-h-11 items-center justify-between gap-3">
                  <span className="break-words text-sm font-semibold text-text-primary">
                    {name}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={busy}
                    onClick={() => setEditing(true)}
                  >
                    Edit
                  </Button>
                </div>
              </>
            )}
            {editing ? (
              <div className="mt-1 flex flex-wrap gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={busy || value.trim() === name}
                >
                  {busy ? "Saving…" : "Save name"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={cancel}
                >
                  Cancel
                </Button>
              </div>
            ) : null}
          </div>
        </form>
        <EmailChangeControl email={email} />
      </div>
      <ProfilePictureControl
        name={value}
        avatar={avatar}
        busy={busy}
        onUpload={onUploadAvatar}
        onRemove={onRemoveAvatar}
      />
      <ChangePasswordForm mode="inline" />
    </div>
  );
}
