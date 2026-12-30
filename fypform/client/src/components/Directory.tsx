import DataTable from "@/components/DataTable";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
export function Directory() {
  const [role, setRole] = useState<"student" | "advisor">("student");
  const [linkRole, setLinkRole] = useState<"student" | "advisor">("student");
  const directory = trpc.admin.directory.useQuery();
  const utils = trpc.useUtils();
  const link = trpc.admin.linkAccount.useMutation({
    onSuccess: () => {
      void directory.refetch();
      void utils.admin.overview.invalidate();
      void utils.admin.portalRecords.invalidate();
    },
  });
  const enroll = trpc.admin.enroll.useMutation({
    onSuccess: () => {
      void directory.refetch();
      void utils.admin.overview.invalidate();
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
    <div className="admin-directory">
      {directory.isLoading && <p role="status">Loading roster…</p>}
      {directory.error && <p role="alert">{directory.error.message}</p>}
      <div className="admin-console-table"><DataTable>
        <thead><tr><th scope="col">Student</th><th scope="col">ID</th><th scope="col">Advisor</th><th scope="col">Current record</th></tr></thead>
        <tbody>{directory.data?.students.map(student => <tr key={student.id}>
          <td>{student.name}</td><td>{student.id}</td>
          <td>{directory.data?.advisors.find(advisor => advisor.id === student.advisorId)?.name ?? student.advisorId}</td>
          <td>{directory.data?.linkedStudents.some(item => item.id === student.id) ? "Linked" : "No linked record"}</td>
        </tr>)}</tbody>
      </DataTable></div>
      {directory.data?.students.length === 0 && <p>No students have been enrolled.</p>}
      {directory.data?.advisors.length === 0 && (
        <p role="status">Create an advisor first. Select Advisor under Role, enter their name and an ID such as ADV-01, then add them to the roster. You can then enroll students and assign them to that advisor.</p>
      )}
      <form
        className="admin-login-form"
        onSubmit={e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          enroll.mutate({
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
        <button disabled={enroll.isPending || directory.isLoading || (role === "student" && !directory.data?.advisors.length)}>Save roster entry</button>
        {enroll.isSuccess && <p>Roster entry saved.</p>}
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
        <button disabled={assign.isPending || !directory.data?.students.length || !directory.data?.advisors.length}>Save assignment</button>
        {assign.isSuccess && <p>Assignment saved.</p>}
        {(assign.error || directory.error) && (
          <p role="alert">Unable to load or update assignments.</p>
        )}
      </form>
      <form className="admin-login-form" onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        link.mutate({ role: linkRole, id: String(fields.get("rosterId")), email: String(fields.get("email")) });
      }}>
        <h3>Link a verified Clerk account</h3>
        <label>Role <select value={linkRole} onChange={event => {
          setLinkRole(event.target.value === "advisor" ? "advisor" : "student");
          link.reset();
        }}><option value="student">Student</option><option value="advisor">Advisor</option></select></label>
        <label>Roster entry <select key={linkRole} name="rosterId" required defaultValue="">
          <option value="" disabled>Choose a roster entry</option>
          {(linkRole === "student" ? directory.data?.students : directory.data?.advisors)?.map(entry => (
            <option value={entry.id} key={entry.id}>{entry.name} ({entry.id})</option>
          ))}
        </select></label>
        <label>Verified Clerk email <input name="email" type="email" required /></label>
        <button disabled={link.isPending}>{link.isPending ? "Linking…" : "Link account"}</button>
        {link.isSuccess && <p role="status">Account linked.</p>}
        {link.error && <p role="alert">{link.error.message}</p>}
      </form>
    </div>
  );
}
