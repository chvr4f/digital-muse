import { signOut } from "@/app/auth/actions";

export default function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="nav-link text-[0.6875rem] uppercase tracking-[0.28em] text-bone/70 transition-colors duration-300 hover:text-bone"
      >
        Sign out
      </button>
    </form>
  );
}
