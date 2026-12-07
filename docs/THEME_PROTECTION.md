# THEME_PROTECTION

## Status

Implemented.

Protection architecture accepted.

Theme Protection remains independent of:

- governance
- publication authority
- authorization
- authentication
- City Context

Theme Protection exists to prevent accidental loss of work.

It does not determine who may edit or publish Themes.

---

# Purpose

Theme Protection ensures that users cannot accidentally lose Theme work while editing:

- City Themes
- Global Themes

Protection applies to:

- Draft editing
- Publication preparation
- Restore Defaults preparation
- Logo association workflows
- Raw JSON editing surfaces where applicable

Protection does not:

- publish Themes
- approve Themes
- grant Theme authority
- alter Theme governance

---

# Protected Domains

## City Theme

### Draft Theme

Tracked independently.

### Publication State

Tracked independently.

### Raw JSON Inputs

Tracked independently.

---

## Global Theme

### Draft Theme

Tracked independently.

### Publication State

Tracked independently.

### Logo Upload

Independent persistence domain.

### Logo Association

Independent persistence domain.

### Raw JSON Inputs

Tracked independently.

---

# Protection States

Theme Protection uses the shared protection contract.

Supported states:

```text
Clean
Dirty
Saving
Saved
Partially Saved
Failed
Unconfirmed
Retry Pending
Abandoned
```

---

# Dirty State Rules

Dirty state occurs when:

- editable Theme values differ from baseline
- raw JSON differs from applied Theme values
- logo uploads are pending
- logo association differs from persisted state
- publication state differs from persisted state

Dirty state does not occur from:

- focus changes
- section expansion
- preview interactions
- viewing Theme values

---

# Save Draft

Save Draft:

```text
Updates Draft baseline

Does not update Published baseline
```

Successful save:

```text
Draft → Clean
```

Publication state remains unchanged.

---

# Publish

Publish:

```text
Independent operation
```

Publication success:

- does not erase unrelated dirty changes
- does not imply all domains are clean

Protection remains active for unresolved work.

---

# Restore Defaults

Restore Defaults is a write operation.

Protection applies before execution.

Users receive:

```text
Stay

Leave
```

decisions before discarding local work.

---

# Raw JSON Behavior

Invalid JSON remains:

```text
Dirty
```

and must not be treated as persisted.

Valid but unapplied JSON remains:

```text
Dirty
```

until applied and saved.

---

# Navigation Protection

Protection applies to:

- shell navigation
- settings-section switching
- logout
- programmatic navigation
- reload
- tab close

Protection uses:

```text
Stay

Leave
```

flow.

No auto-save is performed.

---

# Browser Behavior

Validated:

✅ Stay / Leave

✅ Shell Navigation

✅ Settings Switching

✅ Logout

✅ Reload

✅ Tab Close

Known limitations:

⚠ Browser Back

⚠ Browser Forward

These remain platform-wide limitations.

---

# Theme Blocker 001

Theme Protection does not resolve:

```text
Ambiguous write settlement
after abandonment and re-entry
```

This remains a separate architectural limitation.

Theme Protection must preserve:

```text
Unconfirmed
```

state and must not invent settlement.

---

# Relationship To Theme Contract Repair

Theme Protection and Theme Contract Repair are separate workstreams.

Theme Protection governs:

```text
User safety
```

Theme Contract Repair governs:

```text
Theme structure
Theme DTO
Theme validation
Theme compatibility
```

Repair work must preserve Theme Protection behavior.

---

# Relationship To City Context

Theme Protection is a prerequisite to City Context.

City Context switching must eventually use the same protection system before changing city scope.

Theme Protection itself does not introduce City Context behavior.