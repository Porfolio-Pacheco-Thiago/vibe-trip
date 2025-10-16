"use client"

import type { Activity } from "@/lib/activities-data"
import Link from "next/link"
import Image from "next/image"

interface ActivityListProps {
  activities: Activity[]
}

export default function ActivityList({ activities }: ActivityListProps) {
  if (activities.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>No hay opciones disponibles</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {activities.map((activity) => (
        <Link
          key={activity.id}
          href={`/activity/${activity.id}`}
          className="group flex gap-3 rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-md">
            <Image
              src={activity.image || "/placeholder.svg"}
              alt={activity.name}
              fill
              className="object-cover transition-transform group-hover:scale-105"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between">
            <div>
              <h3 className="mb-1 font-semibold text-foreground line-clamp-1">{activity.name}</h3>
              <p className="text-sm text-muted-foreground">
                {activity.type} • {activity.location.city}
              </p>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-sm">
                <span className="font-semibold text-foreground">{activity.rating}</span>
                <span className="text-secondary">★</span>
              </div>
              <div className="font-bold text-primary">${activity.price.toLocaleString()}</div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}
