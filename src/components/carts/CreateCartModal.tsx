import { CircleAlert, Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/services/supabase';
import { FreeDeliveryProgress } from './FreeDeliveryProgress';
import { cartError } from './cartUtils';

interface JoinedCommunity {
  id: string;
  name: string;
  general_area?: string | null;
}
interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCartCreated: (id: string) => void;
  userCommunities: JoinedCommunity[];
  defaultCommunityId?: string;
}
const newItem = () => ({ key: crypto.randomUUID(), name: '', quantity: '1', price: '', notes: '' });
type DraftItem = ReturnType<typeof newItem>;

function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{title}</span>
      {children}
    </label>
  );
}

function Choices({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: string; text: string }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className="min-h-11 rounded-lg border px-3 text-sm font-medium tabular-nums hover:bg-muted aria-pressed:border-border-strong aria-pressed:bg-muted aria-pressed:text-foreground"
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}

export function CreateCartModal({ isOpen, onClose, ...props }: Props) {
  const { user } = useAuth();
  if (!isOpen || !user) return null;
  return <ResidenceDraft key={user.id} {...props} userId={user.id} onClose={onClose} />;
}

type DraftProps = Omit<Props, 'isOpen'> & { userId: string };

function ResidenceDraft(props: DraftProps) {
  const [selected, select] = useState(props.defaultCommunityId);
  const id =
    props.userCommunities.find((row) => row.id === selected)?.id ??
    props.userCommunities[0]?.id ??
    '';
  return <CartDraft key={id} {...props} communityId={id} setCommunityId={select} />;
}

const draftSchema = z.object({
  requestId: z.string().uuid(),
  store: z.string(),
  title: z.string(),
  target: z.string(),
  minutes: z.string(),
  pickup: z.string(),
  items: z
    .array(
      z.object({
        key: z.string(),
        name: z.string(),
        quantity: z.string(),
        price: z.string(),
        notes: z.string(),
      })
    )
    .min(1)
    .max(50),
});

function CartDraft({
  userCommunities,
  communityId,
  setCommunityId,
  userId,
  onClose,
  onCartCreated,
}: DraftProps & { communityId: string; setCommunityId: (id: string) => void }) {
  const storageKey = 'yuvnix:cart-draft:' + userId + ':' + communityId;
  const [draft, setDraft] = useState(() => {
    try {
      const saved = draftSchema.safeParse(JSON.parse(localStorage.getItem(storageKey) ?? 'null'));
      if (saved.success) return saved.data;
    } catch {
      /* Storage may be unavailable in private browsing. */
    }
    return {
      requestId: crypto.randomUUID(),
      store: 'Zepto',
      title: '',
      target: '199',
      minutes: '30',
      pickup: '',
      items: [newItem()],
    };
  });
  const { requestId, store, title, target, minutes, pickup, items } = draft;
  function update<K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      /* Keep the form usable when storage is full. */
    }
  }, [storageKey, draft]);
  function clearDraft() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* Storage may be unavailable. */
    }
  }
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const total = items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.price), 0);

  function changeItem(key: string, field: keyof Omit<DraftItem, 'key'>, value: string) {
    update(
      'items',
      items.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const { data, error } = await supabase.rpc('create_group_cart_with_items', {
        p_id: requestId,
        p_community_id: communityId || userCommunities[0].id,
        p_store: store.trim(),
        p_title: title.trim(),
        p_target: Number(target),
        p_lock_minutes: Number(minutes),
        p_pickup: pickup.trim(),
        p_items: items.map((item) => ({
          name: item.name.trim(),
          quantity: Number(item.quantity),
          price: Number(item.price),
          notes: item.notes.trim(),
        })),
      });
      if (error) throw error;
      clearDraft();
      onCartCreated(data);
      onClose();
    } catch (err) {
      setError(cartError(err, 'The cart could not be saved. Try again.'));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="dialog-sections flex max-h-[85dvh] max-w-xl flex-col gap-0 overflow-hidden bg-card p-0">
        <DialogHeader className="border-b p-5 pr-14 text-left">
          <DialogTitle>Start a cart</DialogTitle>
          <DialogDescription>Add your groceries to a shared order.</DialogDescription>
        </DialogHeader>
        {userCommunities.length === 0 ? (
          <div className="space-y-4 p-5 pt-0">
            <p className="text-sm">Join a residence to start a grocery cart with its members.</p>
            <Button asChild>
              <Link to="/communities" onClick={onClose}>
                Find your residence
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="dialog-form flex min-h-0 flex-col">
            <div className="dialog-scroll min-h-0 overflow-y-auto overscroll-contain">
              <fieldset disabled={saving} className="min-w-0 space-y-5 p-4 sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field title="Residence">
                    <select
                      required
                      value={communityId || userCommunities[0].id}
                      onChange={(event) => setCommunityId(event.target.value)}
                      className="h-11 w-full rounded-lg border bg-card px-3 text-sm"
                    >
                      {userCommunities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field title="Store">
                    <Input
                      list="cart-store-options"
                      required
                      maxLength={80}
                      value={store}
                      onChange={(event) => update('store', event.target.value)}
                    />
                  </Field>
                  <datalist id="cart-store-options">
                    {['Zepto', 'Blinkit', 'Swiggy Instamart', 'Local store'].map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <Field title="Order title">
                  <Input
                    required
                    minLength={3}
                    maxLength={120}
                    placeholder="Late-night snack run"
                    value={title}
                    onChange={(event) => update('title', event.target.value)}
                  />
                </Field>
                <div className="space-y-2">
                  <Field title="Free delivery minimum (₹)">
                    <Input
                      className="max-w-36 font-mono"
                      type="number"
                      min="0.01"
                      max="9999999"
                      step=".01"
                      required
                      value={target}
                      onChange={(event) => update('target', event.target.value)}
                    />
                  </Field>
                  <Choices
                    options={[149, 199, 249, 500].map((n) => ({ value: String(n), text: '₹' + n }))}
                    value={target}
                    onChange={(value) => update('target', value)}
                    label="Store minimum presets"
                  />
                </div>
                <fieldset className="space-y-4 border-y py-4">
                  <legend className="pr-3 font-semibold">Your items</legend>
                  {items.map((item, index) => (
                    <div key={item.key} className="space-y-2">
                      <div className="flex items-end gap-2">
                        <div className="min-w-0 flex-1">
                          <Field title={`Item ${index + 1}`}>
                            <Input
                              required
                              maxLength={120}
                              placeholder="Milk, 500 ml"
                              value={item.name}
                              onChange={(e) => changeItem(item.key, 'name', e.target.value)}
                            />
                          </Field>
                        </div>
                        <div className="w-14">
                          <Field title="Qty">
                            <Input
                              className="px-2"
                              type="number"
                              min="1"
                              max="99"
                              required
                              value={item.quantity}
                              onChange={(e) => changeItem(item.key, 'quantity', e.target.value)}
                            />
                          </Field>
                        </div>
                        <div className="w-20">
                          <Field title="₹ each">
                            <Input
                              className="px-2"
                              type="number"
                              min="0"
                              max="999999"
                              step=".01"
                              required
                              value={item.price}
                              onChange={(e) => changeItem(item.key, 'price', e.target.value)}
                            />
                          </Field>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Input
                          aria-label={`Notes for item ${index + 1}`}
                          placeholder="Brand or substitution (optional)"
                          maxLength={400}
                          value={item.notes}
                          onChange={(e) => changeItem(item.key, 'notes', e.target.value)}
                        />
                        {items.length > 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Remove item ${index + 1}`}
                            onClick={() =>
                              update(
                                'items',
                                items.filter((row) => row.key !== item.key)
                              )
                            }
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={items.length >= 50}
                    onClick={() => update('items', [...items, newItem()])}
                  >
                    <Plus className="mr-2 size-4" />
                    Add another item
                  </Button>
                  <FreeDeliveryProgress total={total} target={Number(target)} />
                </fieldset>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Lock cart after</legend>
                  <Choices
                    options={[15, 30, 45, 60, 120].map((n) => ({
                      value: String(n),
                      text: n >= 60 ? n / 60 + 'h' : n + 'm',
                    }))}
                    value={minutes}
                    onChange={(value) => update('minutes', value)}
                    label="Time until cart locks"
                  />
                </fieldset>
                <Field title="Pickup note (optional)">
                  <Input
                    maxLength={400}
                    placeholder="Meet by the delivery desk"
                    value={pickup}
                    onChange={(event) => update('pickup', event.target.value)}
                  />
                </Field>
              </fieldset>
            </div>
            <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-t bg-card p-3 sm:p-4">
              {error && (
                <p role="alert" className="col-span-full text-sm text-destructive">
                  <CircleAlert
                    aria-hidden="true"
                    size={15}
                    className="mr-1 inline-block align-text-bottom"
                  />
                  {error}
                </p>
              )}
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  if (window.confirm('Discard this cart draft? Your item list will be cleared.')) {
                    clearDraft();
                    onClose();
                  }
                }}
              >
                Discard draft
              </Button>
              <Button className="w-full" disabled={saving}>
                {saving ? 'Starting cart…' : 'Start cart'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
