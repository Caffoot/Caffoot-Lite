<a id="temporary-sign-in-restrictions--v221"></a>

# Temporary Sign-In Restrictions — v2.3.4

If you see **Sign-In Temporarily Restricted**, wait for the time shown before trying again. Using another browser with the same username and IP address won’t shorten the wait. You can [check how the time is worked out](#understand-the-wait) or [get help if you still cannot sign in](#troubleshoot-without-resetting-the-account).

## Sign In And Read The Feedback

You need your existing Caffoot Lite username, password and any required authenticator. No administrator permission or special setting is needed to see sign-in feedback. An administrator creates your login; there is no public registration. MFA means multi-factor authentication: an authenticator code checks your identity alongside your password.

1. Open your organisation's trusted Caffoot Lite address. At **Welcome Back**, enter **Username** and **Password**, then select **Sign In**.
2. If **Verify Your Identity** appears, enter your current six-digit **Authenticator Code**. If **Secure Your Account** appears, follow the [required enrolment instructions](Roles-Section-Permissions-and-MFA.md#required-enrolment-at-sign-in) instead. The same temporary restriction feedback applies during enrolment.
3. Below the limit, incorrect credentials retain the existing generic error. At normal sign-in this is **Unable to sign in. Please check your credentials or contact your administrator.** Check your details privately. The message does not tell you whether a username exists or an account is available.
4. When sign-in is restricted, the existing feedback area shows **Sign-In Temporarily Restricted**, followed by a message such as **Too many unsuccessful sign-in attempts. Please try again in 12 minutes.** Wait for the indicated period before trying again. The message also appears on the failure that reaches the limit.
5. Try again with the correct password and a fresh authenticator code when required. Expiry permits another attempt; all normal account and MFA checks still apply. Successful sign-in clears the counted failures for that IP address and username.

**Back To Sign In** leaves an authenticator challenge or required enrolment and clears its local fields. It does not remove a server restriction. Closing the tab or switching browsers also does not clear it. Never share a password, authenticator code or setup key in a support ticket.

![Caffoot Lite sign-in in the desktop light theme, showing Sign-In Temporarily Restricted and a server-calculated wait of 15 minutes for a fictional username.](../v2.2.1/screenshots/sign-in-restricted-candidate.png)

*The remaining wait appears in the existing sign-in feedback area after repeated unsuccessful attempts. Current sign-in feedback marks this restriction as an error; the wait remains the time shown by Caffoot Lite.*

## Understand The Wait

Caffoot Lite restricts sign-in after five failures in the past 15 minutes for the same username and the same IP address as seen by the server. Adding spaces around the username or changing its capitalisation does not give you more attempts. Another browser using the same IP address and username shares the restriction, even if you enter the correct details there.

The server calculates when enough counted failures will expire to bring the total below five. It rounds the remaining time up to a whole minute: 11 minutes and 1 second is displayed as **12 minutes**; 60 seconds or less is displayed as **1 minute**. For example, fictional user Jamie's failures spread over several minutes can leave less than 15 minutes to wait when the fifth failure occurs.

This is a snapshot when a request is answered, with no live countdown. A blocked retry can show a shorter remaining wait; it does not count as another failure or restart the restriction. After expiry, another unsuccessful attempt can reach five again if four earlier failures are still within the rolling window.

The waiting period controls whether you can try to sign in. The [Audit Trail recording limit](Audit-Trail.md#credential-recording-and-privacy-limits) is separate: it controls how many rejected or blocked attempts are saved to history and does not change the wait, the sign-in response or email-code limits.

## Troubleshoot Without Resetting The Account

Check the username, current password and correct authenticator account. If the password is accepted but the code is rejected, follow the [authenticator time checks](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected). If you were given a temporary password, follow the [mandatory password-change instructions](Roles-Section-Permissions-and-MFA.md#after-an-administrator-gives-you-a-temporary-password). Do not repeatedly reset passwords or enrol again simply to clear a restriction.

If you cannot complete sign-in after the wait, contact your administrator privately. An administrator can check login status and authorised [Audit Trail details](Audit-Trail.md#credential-recording-and-privacy-limits). The warning itself does not show whether a name matched an account or why an earlier attempt failed. Required MFA and permissions still apply. First-administrator setup and password recovery have their existing separate guidance and behaviour.
