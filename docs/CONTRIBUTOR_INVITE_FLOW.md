# Contributor Invite Flow (v1)
## Step 1: Create Contributor Profile

CEO or PLATFORM_ADMIN creates:

Contributor Profile
 
Name
Email
City
Status = Active

System creates:

contributors row

but does not yet grant access.

## Step 2: Create Auth User

Immediately after successful Contributor creation:

auth.users

record is created.

Store:

contributors.auth_user_id
=
auth.users.id

This linkage becomes mandatory.

## Step 3: Send Invite

Instead of generating a temporary password yourself:

Use Supabase Invite / Password Recovery.

Reason:

✅ Password never handled by Electrum

✅ Supabase handles token expiration

✅ Secure by default

✅ Familiar workflow

The email contains:

Set Password

link.

## Step 4: Contributor Sets Password

Contributor chooses their own password.

Electrum never sees it.

Step 5: Contributor Login

Login succeeds only when:

auth.users exists
 
AND
 
contributors.auth_user_id matches
 
AND
 
Contributor is Active
 
AND
 
Contributor is not deleted
 

Which already aligns with the editorial foundation implementation report.

## Required States
### Pending Invitation
Contributor Profile Exists
 
Auth User Exists
 
No Login Yet


### Active Contributor
Contributor Logged In


### Disabled Contributor
Active = False

Login denied.

## Security Invariants

Never:

Generate passwords manually
 
Store temporary passwords
 
Email passwords

Use:

Supabase password setup

only.

## Audit Events

Record:

contributor_created
 
contributor_invited
 
contributor_activated
 
contributor_disabled

in:

admin_action_logs


## Minimum Acceptance Test
CEO
Create Contributor

↓

System
Creates Contributor
 
Creates Auth User
 
Sends Invite

↓

Contributor
Sets Password

↓

Contributor
Logs In

↓

Contributor
Creates Draft
 
Submits Story

↓

Story
Awaiting AI Review

## Active Contributor Definition

Active Contributor

=
Contributor profile exists

+
linked auth.users account

+
is_active = true

+
not deleted

Not:

Contributor is logged in