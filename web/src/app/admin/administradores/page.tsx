import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { createAdmin } from "../actions";

export default async function AdministradoresPage() {
  await requireAdmin();
  const admins = await db.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } });
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">Administradores</h1>
      <div className="card p-0">
        <table className="table">
          <thead><tr><th>Nombre</th><th>Email</th><th>Estado</th></tr></thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id}><td>{a.name}</td><td>{a.email}</td><td>{a.active ? "Activo" : "Bloqueado"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2 className="mb-3 font-medium">Sumar un administrador</h2>
        <ActionForm action={createAdmin} submitLabel="Crear administrador" resetOnSuccess className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="label" htmlFor="name">Nombre</label>
            <input className="input" id="name" name="name" required />
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input className="input" id="email" name="email" type="email" required />
          </div>
          <div>
            <label className="label" htmlFor="password">Contraseña</label>
            <input className="input" id="password" name="password" type="password" minLength={8} required />
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
