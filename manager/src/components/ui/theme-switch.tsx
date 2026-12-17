import { MoonIcon, SunIcon } from "lucide-react"
import { Switch } from "@/src/components/ui/switch"
import { useTheme } from "next-themes"
import { useCallback, useEffect, useState, type HTMLAttributes } from "react"
import { cn } from "@/lib/utils"

type ThemeSwitchProps = HTMLAttributes<HTMLDivElement> & {
  collapsed?: boolean
}

const ThemeSwitch = ({
  className,
  collapsed = false,
  ...props
}: ThemeSwitchProps) => {
  const { resolvedTheme, setTheme } = useTheme()
  const [checked, setChecked] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])
  useEffect(() => setChecked(resolvedTheme === "dark"), [resolvedTheme])

  const handleCheckedChange = useCallback(
    (isChecked: boolean) => {
      setChecked(isChecked)
      setTheme(isChecked ? "dark" : "light")
    },
    [setTheme],
  )

  const sizeClass = cn("h-9 w-20", collapsed && "lg:h-7 lg:w-10")

  if (!mounted) {
    return <div className={cn(sizeClass, className)} aria-hidden="true" />
  }

  return (
    <div
      className={cn(
        "relative flex items-center justify-center",
        sizeClass,
        className,
      )}
      {...props}
    >
      <Switch
        checked={checked}
        onCheckedChange={handleCheckedChange}
        aria-label="Alternar tema"
        className={cn(
          "peer absolute inset-0 h-full w-full rounded-full border-0 bg-input/50 transition-colors",
          "data-[state=checked]:bg-input/50 data-[state=unchecked]:bg-input/50",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "[&>span]:z-10 [&>span]:h-7 [&>span]:w-7 [&>span]:rounded-full [&>span]:bg-background [&>span]:shadow",
          "data-[state=unchecked]:[&>span]:translate-x-1",
          "data-[state=checked]:[&>span]:translate-x-[44px]",
          collapsed &&
            "lg:[&>span]:h-4 lg:[&>span]:w-4 lg:data-[state=unchecked]:[&>span]:translate-x-0.5 lg:data-[state=checked]:[&>span]:translate-x-5",
        )}
      />

      <span
        className={cn(
          "pointer-events-none absolute left-2 inset-y-0 z-0 flex items-center justify-center",
          collapsed && "lg:left-1",
        )}
      >
        <SunIcon
          className={cn(
            "h-4 w-4 transition-all duration-200 ease-out",
            collapsed && "lg:h-3 lg:w-3",
            checked ? "text-muted-foreground/70" : "text-foreground scale-110",
          )}
        />
      </span>

      <span
        className={cn(
          "pointer-events-none absolute right-2 inset-y-0 z-0 flex items-center justify-center",
          collapsed && "lg:right-1",
        )}
      >
        <MoonIcon
          className={cn(
            "h-4 w-4 transition-all duration-200 ease-out",
            collapsed && "lg:h-3 lg:w-3",
            checked ? "text-foreground scale-110" : "text-muted-foreground/70",
          )}
        />
      </span>
    </div>
  )
}

export default ThemeSwitch
