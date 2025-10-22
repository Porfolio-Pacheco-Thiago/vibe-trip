// Menú de usuario para Navbar/Footer
'use client';
import { useState } from 'react';
import { User, LogOut, Pencil, Settings } from 'lucide-react';
import Link from 'next/link';

export default function UserMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        className="rounded-full bg-primary/10 p-2 hover:bg-primary/20 transition"
        onClick={() => setOpen((v) => !v)}
        aria-label="Cuenta"
      >
        <User className="h-6 w-6 text-black" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-44 bg-white border border-border rounded-lg shadow-lg z-50">
          <ul className="py-2 text-black">
            <li>
              <Link
                href="/profile/edit"
                className="flex items-center gap-2 px-4 py-2 text-sm text-black hover:bg-primary/10"
                onClick={() => setOpen(false)}
              >
                <Pencil className="h-4 w-4" /> Editar perfil
              </Link>
            </li>
            <li>
              <button
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-black hover:bg-primary/10 text-left"
                onClick={() => {
                  document.cookie = 'vibetrip_token=; path=/; max-age=0';
                  window.location.reload();
                }}
              >
                <LogOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
