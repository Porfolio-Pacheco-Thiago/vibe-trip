# Dokploy Deployment Lifecycle & Persistence Explanation

This document explains how data persistence works in our Dokploy environment, specifically regarding the interaction between Docker builds, container lifecycles, and host volume mounts.

## The Deployment Process

When a deployment is triggered in Dokploy, the following sequence occurs:

1.  **Image Build:**
    *   Dokploy builds a new Docker image using the project's `Dockerfile`.
    *   The `Dockerfile` instructions (e.g., `RUN mkdir -p /app/uploads`) create empty directory structures *inside* the image filesystem.
    *   These directories exist in the image but are effectively placeholders.

2.  **Container Replacement:**
    *   The old running container is stopped and removed.
    *   Any data stored *only* in the container's ephemeral filesystem is destroyed.
    *   **Crucially**, our persistent data (uploads, database files) is safe because it resides on the **host** machine, specifically at:
        `/etc/dokploy/applications/vibetrip-backend-cvuaqz/files/uploads/`

3.  **Volume Mounting:**
    *   The new container starts up.
    *   Docker applies the volume configuration defined in `docker-compose.yaml`:
        ```yaml
        volumes:
          - ../files/uploads:/app/uploads
        ```
    *   This mount operation **overlays** the host directory (`.../files/uploads`) onto the container's directory (`/app/uploads`).
    *   The empty directories created during the build step (Step 1) are hidden/overridden by the actual content from the host.
    *   As a result, all existing files (restaurants, tours, reviews, etc.) are immediately accessible to the application.

4.  **Permissions & Ownership:**
    *   **Scenario:** Files on the host were created by the previous container process.
    *   **Check:** The previous container ran as a non-root user (likely UID 1000).
    *   **New Container:** The new container also runs as the `app` user, which is configured with UID 1000 in the `Dockerfile`.
    *   **Result:** Since the numeric User ID (UID) matches between the old and new containers, the new process has full read/write access to the files, even if the username string differs (e.g., `ubuntu` vs `app`).
    *   **Conclusion:** Permissions work seamlessly.
