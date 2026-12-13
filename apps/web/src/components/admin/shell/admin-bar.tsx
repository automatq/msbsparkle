"use client";

import { Menu, useMantineColorScheme, type MantineColorScheme } from "@mantine/core";
import {
  Check,
  ExternalLink,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Search,
  Sun,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "cn";
import { FindPanel } from "./find-panel";
import { locate, makingsFor, placesFor } from "./places";

/** Who is signed in, as far as the bar needs to know. */
export type BarAccount = {
  brand: string;
  email: string;
  scopeLabel: string;
  isSuperAdmin: boolean;
  logout: () => Promise<void>;
};

const never = () => () => {};

/** Whether this is an Apple device, where shortcuts are written with ⌘. */
function useApple(): boolean {
  return useSyncExternalStore(
    never,
    () => /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform),
    () => false,
  );
}

const focusRing = "focus-visible:outline-bar-foreground focus-visible:outline-offset-[-2px]";

/**
 * The admin's one piece of furniture, along the bottom: who you are, the five places, Find
 * (⌘K) and New. Opening Find turns the bar itself into the panel. Dark in both schemes.
 */
export function AdminBar({ account }: { account: BarAccount }) {
  const [finding, setFinding] = useState(false);
  const findButton = useRef<HTMLButtonElement>(null);
  const wasFinding = useRef(false);
  const apple = useApple();
  const pathname = usePathname();
  const here = locate(pathname)?.place.key;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setFinding((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Closing Find puts the focus back where it was opened from.
  useEffect(() => {
    if (wasFinding.current && !finding) findButton.current?.focus();
    wasFinding.current = finding;
  }, [finding]);

  return (
    <>
      {/* Lets the work run out underneath instead of being cut off. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-24 bg-linear-to-t from-background from-30% to-transparent print:hidden"
      />
      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 print:hidden",
          finding ? "z-[150]" : "z-40",
        )}
      >
        {finding ? (
          <div
            aria-hidden="true"
            className="pointer-events-auto fixed inset-0 bg-scrim/30"
            onClick={() => setFinding(false)}
          />
        ) : null}
        <div className="relative flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-start sm:px-8">
          <div
            className={cn(
              "pointer-events-auto overflow-hidden rounded-[32px] bg-bar text-bar-foreground shadow-lift",
              finding && "w-full sm:w-[38rem]",
            )}
          >
            {finding ? (
              <FindPanel isSuperAdmin={account.isSuperAdmin} onClose={() => setFinding(false)} />
            ) : (
              <nav
                aria-label="Admin"
                className="flex h-16 items-center gap-0.5 p-2 max-sm:gap-0 max-sm:p-1.5"
              >
                <AccountMenu account={account} />
                <ul className="flex items-center gap-0.5 max-sm:gap-0">
                  {placesFor(account.isSuperAdmin).map((place) => {
                    const active = place.key === here;
                    return (
                      <li key={place.key}>
                        <Link
                          href={place.href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex h-12 items-center rounded-full px-2.5 text-sm font-medium transition-colors sm:px-4",
                            focusRing,
                            active
                              ? "bg-bar-raised text-bar-foreground"
                              : "text-bar-muted hover:text-bar-foreground",
                          )}
                        >
                          <place.icon className="size-5 sm:hidden" aria-hidden />
                          <span className="max-sm:sr-only">{place.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <button
                  ref={findButton}
                  type="button"
                  onClick={() => setFinding(true)}
                  aria-keyshortcuts="Meta+K Control+K"
                  data-testid="find-open"
                  className={cn(
                    "flex h-12 items-center gap-2 rounded-full px-3.5 text-sm text-bar-muted transition-colors hover:bg-bar-raised hover:text-bar-foreground max-sm:px-2.5",
                    focusRing,
                  )}
                >
                  <Search className="size-4.5" aria-hidden />
                  <span className="max-sm:sr-only">Find</span>
                  <kbd className="narrow hidden font-sans text-xs md:inline">
                    {apple ? "⌘K" : "Ctrl K"}
                  </kbd>
                </button>
                <NewMenu isSuperAdmin={account.isSuperAdmin} />
              </nav>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** Three strips of service colour: the same mark as the public site's bar. */
function Mark() {
  return (
    <span className="flex items-center gap-0.5" aria-hidden>
      <span data-hue="lagoon" className="h-4 w-1.5 rounded-[3px] bg-hue" />
      <span data-hue="cobalt" className="h-4 w-1.5 rounded-[3px] bg-hue" />
      <span data-hue="marigold" className="h-4 w-1.5 rounded-[3px] bg-hue" />
    </span>
  );
}

const SCHEMES: { value: MantineColorScheme; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "auto", label: "Match device", icon: Monitor },
];

/** The mark: whose business this is, who you are, light or dark, and signing out. */
function AccountMenu({ account }: { account: BarAccount }) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <Menu position="top-start" offset={12} width={264} withinPortal>
      <Menu.Target>
        <button
          type="button"
          aria-label="Your account"
          data-testid="account-menu"
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-full transition-colors hover:bg-bar-raised aria-expanded:bg-bar-raised max-sm:size-11",
            focusRing,
          )}
        >
          <Mark />
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        <div className="px-3 pt-2 pb-2.5">
          <p className="wide text-base font-semibold">{account.brand}</p>
          <p className="truncate text-sm text-muted-foreground">{account.email}</p>
          <p className="text-sm text-muted-foreground">{account.scopeLabel}</p>
        </div>
        <Menu.Divider />
        <Menu.Label>Appearance</Menu.Label>
        {SCHEMES.map(({ value, label, icon: Icon }) => (
          <Menu.Item
            key={value}
            leftSection={<Icon size={15} strokeWidth={1.75} />}
            rightSection={colorScheme === value ? <Check size={15} /> : null}
            onClick={() => setColorScheme(value)}
          >
            {label}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item
          component="a"
          href="/"
          target="_blank"
          leftSection={<ExternalLink size={15} strokeWidth={1.75} />}
        >
          Open the website
        </Menu.Item>
        <form action={account.logout}>
          <Menu.Item
            component="button"
            type="submit"
            closeMenuOnClick={false}
            leftSection={<LogOut size={15} strokeWidth={1.75} />}
          >
            Sign out
          </Menu.Item>
        </form>
      </Menu.Dropdown>
    </Menu>
  );
}

/** One plus for everything new, whichever page this is. */
function NewMenu({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  return (
    <Menu position="top-end" offset={12} width={200} withinPortal>
      <Menu.Target>
        <button
          type="button"
          aria-label="New"
          className={cn(
            "ml-1 grid size-12 shrink-0 place-items-center rounded-full bg-bar-foreground text-bar transition-[opacity,transform] hover:opacity-90 active:scale-95 max-sm:ml-0.5 max-sm:size-11 motion-reduce:active:scale-100 [&[aria-expanded=true]_svg]:rotate-45",
            focusRing,
          )}
        >
          <Plus className="size-5 transition-transform duration-200" aria-hidden />
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>New</Menu.Label>
        {makingsFor(isSuperAdmin).map((m) => (
          <Menu.Item key={m.href} component={Link} href={m.href}>
            {m.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
