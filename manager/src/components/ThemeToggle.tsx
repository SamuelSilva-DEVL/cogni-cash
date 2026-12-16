import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { cn } from "@/src/lib/utils"
import { Switch } from "@/src/components/ui/switch"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/src/components/ui/tooltip"

type ThemeToggleProps = {
  collapsed: boolean
}

function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

export function ThemeToggle({ collapsed }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = mounted && resolvedTheme === "dark"
  const label = isDark ? "Tema escuro" : "Tema claro"
  const icon = isDark ? (
    <Moon className="h-4 w-4" />
  ) : (
    <Sun className="h-4 w-4" />
  )

  function handleCheckedChange(checked: boolean) {
    const next = checked ? "dark" : "light"
    setTheme(next === systemTheme() ? "system" : next)
  }

  const control = (
    <Switch
      checked={isDark}
      onCheckedChange={handleCheckedChange}
      disabled={!mounted}
      aria-label={label}
    />
  )

  return (
    <div
      className={cn(
        "mb-1 flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-sidebar-foreground",
        collapsed && "lg:justify-center lg:px-0",
      )}
    >
      <span className={cn("text-muted-foreground", collapsed && "lg:hidden")} aria-hidden="true">
        {icon}
      </span>
      <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:hidden")} aria-live="polite">
        {label}
      </span>
      {collapsed ? (
        <>
          <span className="lg:hidden">{control}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="hidden lg:inline-flex">{control}</span>
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        </>
      ) : (
        control
      )}
    </div>
  )
}
