import { useState } from "react";
import { trpc } from "@/lib/trpc";
export function Directory({ password }: { password: string }) {
  const [role, setRole] = useState<"student" | "advisor">("student");
  const rotate = trpc.admin.rotateKey.useMutation();
  const directory = trpc.admin.directory.useQuery({ password });
  const enroll = trpc.admin.enroll.useMutation({
    onSuccess: () => {
      void directory.refetch();
    },
  });
  const assign = trpc.admin.assign.useMutation({
    onSuccess: () => {
      void directory.refetch();
    },
  });
  const choices = directory.data?.advisors.map(a => (
    <option key={a.id} value={a.id}>
      {a.name} ({a.id})
    </option>
  ));
  return (
    <details className="admin-login-card">
      <summary>Manage advisor assignments and access</summary>
      {directory.data?.advisors.length === 0 && (
        <p role="status">Create an advisor first. Select Advisor under Role, enter their name and an ID such as ADV-01, then create their access key. You can then enroll students and assign them to that advisor.</p>
      )}
      <form
        className="admin-login-form"
        onSubmit={e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          enroll.mutate({
            password,
            role,
            id: String(f.get("id")),
            name: String(f.get("name")),
            advisorId: String(f.get("advisor") ?? ""),
          });
        }}
      >
        <h3>Enroll a person</h3>
        <label>
          Role
          <select
            value={role}
            onChange={e => { setRole(e.target.value as typeof role); enroll.reset(); }}
          >
            <option value="student">Student</option>
            <option value="advisor">Advisor</option>
          </select>
        </label>
        <label>
          Full name
          <input name="name" required maxLength={150} />
        </label>
        <label>
          {role === "student" ? "Student ID" : "Advisor ID"}
          <input name="id" required
            pattern={role === "student" ? "[Aa][Ii][Uu][A-Za-z0-9]{8}" : undefined}
            maxLength={role === "student" ? 11 : 80}
            placeholder={role === "student" ? "AIU12345678" : "ADV-01"}
            title={role === "student" ? "Enter AIU followed by 8 letters or digits, for 11 characters total." : undefined}
          />
          {role === "student" && <small>Use the full 11-character student ID, for example AIU12345678.</small>}
        </label>
        {role === "student" && (
          <label>
            Assigned advisor
            <select name="advisor" required>
              {choices}
            </select>
          </label>
        )}
        <button disabled={enroll.isPending || directory.isLoading || (role === "student" && !directory.data?.advisors.length)}>Create access key</button>
        {enroll.data && (
          <label>
            Share privately with the account holder
            <input readOnly value={enroll.data.key} />
          </label>
        )}
        {enroll.error && (
          <p role="alert">
            {enroll.error.message}
          </p>
        )}
      </form>
      <form
        className="admin-login-form"
        onSubmit={e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          assign.mutate({
            password,
            studentId: String(f.get("student")),
            advisorId: String(f.get("advisor")),
          });
        }}
      >
        <h3>Reassign student</h3>
        <label>
          Student and current advisor
          <select name="student" required>
            {directory.data?.students.map(s => (
              <option value={s.id} key={s.id}>
                {s.name} ({s.id}) · {s.advisorId}
              </option>
            ))}
          </select>
        </label>
        <label>
          New advisor
          <select name="advisor" required>
            {choices}
          </select>
        </label>
        <button disabled={assign.isPending}>Save assignment</button>
        {assign.isSuccess && <p>Assignment saved.</p>}
        {(assign.error || directory.error) && (
          <p role="alert">Unable to load or update assignments.</p>
        )}
      </form>
      <form
        className="admin-login-form"
        onSubmit={e => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const account = String(fields.get("account"));
          const split = account.indexOf(":");
          rotate.mutate({
            password,
            role: account.slice(0, split) as "student" | "advisor",
            id: account.slice(split + 1),
          });
        }}
      >
        <h3>Replace a lost access key</h3>
        <label>
          Account
          <select name="account" required>
            <option value="">Choose an account</option>
            {directory.data?.advisors.map(a => (
              <option key={a.id} value={"advisor:" + a.id}>
                Advisor · {a.name} ({a.id})
              </option>
            ))}
            {directory.data?.students.map(s => (
              <option key={s.id} value={"student:" + s.id}>
                Student · {s.name} ({s.id})
              </option>
            ))}
          </select>
        </label>
        <button disabled={rotate.isPending}>
          Invalidate old key and issue replacement
        </button>
        {rotate.data && (
          <label>
            Replacement access key
            <input readOnly value={rotate.data.key} />
          </label>
        )}
        {rotate.error && <p role="alert">Unable to replace the access key.</p>}
      </form>
    </details>
  );
}
