<!--
  @component
  @name StartOverConfirm
  @description
    Asks for confirmation before a report built from the user's own data is
    discarded to return to data entry. The wording covers both a pasted
    earnings record and a typed benefit amount.

    The parent owns whether the dialog is open. Escape and a click on the
    backdrop are reported as `oncancel` and do not close the dialog by
    themselves; the parent closes it by setting `open` to false.

  @example
    <StartOverConfirm
      open={confirming}
      onconfirm={startOver}
      oncancel={() => (confirming = false)}
    />
-->

<script lang="ts">
interface Props {
  open: boolean;
  onconfirm: () => void;
  oncancel: () => void;
}

let { open, onconfirm, oncancel }: Props = $props();

let dialogEl: HTMLDialogElement | undefined = $state();

$effect(() => {
  if (!dialogEl) return;
  if (open && !dialogEl.open) {
    dialogEl.showModal();
  } else if (!open && dialogEl.open) {
    dialogEl.close();
  }
});

function handleCancel(event: Event) {
  // Escape would close the dialog without the parent knowing.
  event.preventDefault();
  oncancel();
}

function handleClose() {
  // The dialog closed by some route other than the ones above. Tell the
  // parent, or it would go on believing the dialog is open.
  if (open) oncancel();
}

function handleClick(event: MouseEvent) {
  // A native <dialog> does not close on a backdrop click. A click outside
  // the content lands on the dialog element itself.
  if (event.target === dialogEl) oncancel();
}
</script>

<dialog
  bind:this={dialogEl}
  aria-labelledby="start-over-heading"
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleClick}
>
  <div class="content">
    <h2 id="start-over-heading">Start over?</h2>
    <p>This clears the information you entered.</p>
    <div class="actions">
      <button type="button" class="secondary" onclick={oncancel}>
        Keep my report
      </button>
      <button type="button" class="primary" onclick={onconfirm}>
        Start over
      </button>
    </div>
  </div>
</dialog>

<style>
  dialog {
    border: none;
    border-radius: 8px;
    padding: 0;
    max-width: min(420px, 90vw);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
  }

  dialog::backdrop {
    background: rgba(0, 0, 0, 0.4);
  }

  /* Padding is on the content, not the dialog, so that a click anywhere
     inside the box is a click on the content and not on the backdrop. */
  .content {
    padding: 1.5em;
  }

  h2 {
    margin: 0 0 0.5em;
    font-size: 1.25em;
  }

  p {
    margin: 0 0 1.5em;
    line-height: 1.5;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 0.75em;
  }

  button {
    border-radius: 4px;
    padding: 0.5em 1em;
    font-size: 0.95em;
    font-weight: 600;
    cursor: pointer;
  }

  .secondary {
    background: #fff;
    color: #1f4e5c;
    border: 1px solid #4a90a4;
  }

  .secondary:hover {
    background: #f0f7fa;
  }

  .primary {
    background: #2f6f82;
    color: #fff;
    border: 1px solid #2f6f82;
  }

  .primary:hover {
    background: #25596a;
  }

  button:focus-visible {
    outline: 2px solid #1f4e5c;
    outline-offset: 2px;
  }
</style>
