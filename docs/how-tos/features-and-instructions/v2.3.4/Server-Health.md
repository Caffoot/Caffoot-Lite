# Check Server Health

Use **Server Health** to check whether your installation has space to save data, see how much processor time and memory it uses, or confirm the running application version. The page is read-only. You can leave it without saving or cancelling anything.

## Before You Start

Sign in as an active administrator with [multi-factor authentication (MFA)](Roles-Section-Permissions-and-MFA.md). You do not need to switch on an optional feature. Keep screenshots private if they show internal network addresses.

## View The Latest Readings

1. Open **Settings & Data** and select **Server Health**, between **System Maintenance** and **Optional Features**.
2. Check **Last Updated**. It shows the time of the last successful response in your browser’s local time. **Measuring…** means the processor needs a second reading.
3. Leave the page visible for the next automatic update, every five seconds. Select **Refresh** for an earlier reading. If a request is already running, wait for it to finish.
4. Switch to another section, hide the browser tab or sign out to stop updates. Returning to the page starts a fresh reading. Caffoot Lite keeps no monitoring history.

![Server Health in Settings & Data with CPU and memory usage, filesystem space, the running version and two network interfaces.](screenshots/server-health.png)

*Check Available under Data Storage when you need to know how much space the application can use. Your limits, network addresses and operating system may differ.*

## Read The Four Cards

### Processor & Memory

**CPU Usage** shows the share of available processing time used by the container between readings. **CPU Limit** shows the configured quota in CPU equivalents. For example, with a limit of two CPUs and at least two CPUs available, five seconds of processor time over a five-second interval uses 50% of the allowance.

**No Quota** means the container has no explicit CPU quota at this level. The page then uses the number of CPUs the application may run on. It also uses that number if it is lower than the quota. Other workloads can share those CPUs. A higher-level CPU limit may still restrict the container. Server Health cannot detect that limit, so the percentage may not reflect the full allowance imposed by Docker or its host.

**Memory Usage** compares memory in use, including cached data, with the configured limit. **No Limit Set** means there is no limit at this level. You can still see the amount used when available. A percentage needs a known limit. A higher-level limit may still apply.

### Data Storage

**Filesystem Usage** covers the whole filesystem that holds your persistent data. **Used** can include other applications. **Available** is the space the application can use. **Total** includes any space the filesystem reserves, so Used and Available may add up to less than Total.

For example, if only 2 GiB is available, check what else shares that storage before adding large attachments. You cannot tell how large the Caffoot Lite database is from this figure. Check your [backup arrangements](Installation.md#back-up-and-maintain-your-installation) before changing storage. Do not delete files from the data directory to free space.

Memory and storage use binary units. One gibibyte (GiB) is 1,024 mebibytes (MiB).

### System Information

Use **Application Version** to check which version is running. **Operating System** describes the container image. **Architecture** identifies the processor architecture visible to the application, such as AMD64 or ARM64. **Linux Kernel** is the kernel the container shares with its Linux environment. **Application Uptime** counts from the application starting and resets when it restarts, even if the physical server stays on.

### Network Information

Each visible network interface has a name, an **Interface State** and a **Container IPv4 Address** when available. **Up** describes the interface. It does not confirm Internet access or email delivery. Keep using your normal HTTPS address to open Caffoot Lite. Docker can give the container a different address.

## If A Reading Is Missing Or Old

| What You See | What To Do |
| --- | --- |
| **Stale** | The last update failed or the page has just resumed. Treat the figures as old until Last Updated changes and Stale clears. Check your connection and select **Refresh**. |
| **Unavailable** | The installation cannot supply that reading safely, or no response has succeeded yet. Continue with the other cards. A missing reading does not mean zero usage. |
| Processor and memory figures stay unavailable | Docker may share resource counters with other workloads or hide them. Check the limits in your usual administration tools. Keep the container’s existing permissions. |
| No Server Health tab or the sign-in page returns | Check that you are signed in as an administrator, complete MFA and reopen **Settings & Data**. |
