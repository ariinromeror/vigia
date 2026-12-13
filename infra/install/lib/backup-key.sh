# shellcheck shell=bash
# Makes the age key pair for the local backups inside the vigia-backup image. The private
# key is shown once on the terminal and never written anywhere; only the public key is stored.

show_private_key() {
  info ""
  info "Your backup key. Without it a backup cannot be opened. Save it NOW in a password manager or on paper:"
  info ""
  info "  $1"
  info ""
}

confirm_private_key() {
  local last4="${1: -4}" answer
  while true; do
    read -r -p "Type the last 4 characters of the key to confirm you saved it: " answer \
      || die INSTALL_BACKUP_KEY "no confirmation received; no key was stored, run the installer again"
    [[ "${answer^^}" == "${last4^^}" ]] && return 0
    warn "those characters do not match the end of the key; try again"
  done
}

# create_backup_key ENV_FILE IMAGE_TAG
create_backup_key() {
  local file="$1" tag="$2" out recipient identity
  if env_has "$file" VIGIA_BACKUP_AGE_RECIPIENT; then
    info "Backup key: already set, nothing to do"
    return 0
  fi
  out="$(docker run --rm --entrypoint age-keygen "ghcr.io/ariinromeror/vigia-backup:$tag" 2>/dev/null)" || out=""
  recipient="$(sed -n 's/^# public key: //p' <<<"$out")"
  identity="$(grep '^AGE-SECRET-KEY-' <<<"$out" || true)"
  [[ -n "$recipient" && -n "$identity" ]] \
    || die INSTALL_BACKUP_KEY "could not create the backup key with the vigia-backup image ($tag)"
  show_private_key "$identity"
  confirm_private_key "$identity"
  env_put "$file" VIGIA_BACKUP_AGE_RECIPIENT "$recipient"
  info "Backup key saved (public part only)."
}
