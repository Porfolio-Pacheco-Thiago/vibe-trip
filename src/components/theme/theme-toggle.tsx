"use client"

import { Moon, Sun } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useTheme } from "next-themes"

type ThemeToggleProps = {
  floating?: boolean
  className?: string
}

export default function ThemeToggle({ floating = true, className }: ThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const toggleTheme = () => {
    const current = (theme ?? resolvedTheme) === "dark" ? "dark" : "light"
    setTheme(current === "light" ? "dark" : "light")
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className={cn(
        "h-9 w-9 rounded-full border-0 bg-transparent p-0 shadow-none hover:bg-transparent",
        floating && "fixed right-4 top-4 z-50",
        className,
      )}
      aria-label="Toggle theme"
    >
      {mounted ? (
        (theme ?? resolvedTheme) === "light" ? (
          <Moon className="h-5 w-5 text-foreground" />
        ) : (
          <Sun className="h-5 w-5 text-foreground" />
        )
      ) : (
        // render nothing until mounted to avoid SSR/CSR mismatch
        null
      )}
    </Button>
  )
}
