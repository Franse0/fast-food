import { requireAdmin } from "@/lib/session";
import { createRestaurant } from "../../actions";
import { ActionForm } from "@/components/action-form";

export default async function NuevoLocalPage() {
  await requireAdmin();
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">Dar de alta un local</h1>
      <p className="text-sm text-stone-600">
        Se crea el local y el usuario del dueño con una contraseña temporal. Por ahora cada dueño tiene un solo local.
      </p>
      <div className="card">
        <ActionForm
          action={createRestaurant}
          submitLabel="Crear local"
          resetOnSuccess
          linkToRestaurant
        >
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-2 font-medium">Local</legend>
            <div className="md:col-span-2">
              <label className="label" htmlFor="name">Nombre</label>
              <input className="input" id="name" name="name" required />
            </div>
            <div>
              <label className="label" htmlFor="address">Dirección</label>
              <input className="input" id="address" name="address" />
            </div>
            <div>
              <label className="label" htmlFor="phone">Teléfono del local</label>
              <input className="input" id="phone" name="phone" />
            </div>
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-2 font-medium">Dueño</legend>
            <div>
              <label className="label" htmlFor="ownerName">Nombre</label>
              <input className="input" id="ownerName" name="ownerName" required />
            </div>
            <div>
              <label className="label" htmlFor="ownerEmail">Email</label>
              <input className="input" id="ownerEmail" name="ownerEmail" type="email" required />
            </div>
            <div>
              <label className="label" htmlFor="ownerPhone">Teléfono</label>
              <input className="input" id="ownerPhone" name="ownerPhone" />
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="internalNotes">Notas internas (contacto, acuerdos)</label>
            <textarea className="input" id="internalNotes" name="internalNotes" rows={3} />
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
