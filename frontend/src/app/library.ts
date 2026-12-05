import { reactive } from 'vue';
import { filterKey, filterLibrary, parseFilter } from '../state';
import type { App, LibraryFilter } from '../state';
import type { IconName } from '../ui';
import { openCategoryDialog } from './dialogs';
import { changeCategory } from './actions';
import { categoryNames, setMode, shell } from './shell';

export interface FilterRow {
    key: string;
    label: string;
    icon?: IconName;
    count: number;
    category: boolean;
    tone?: string;
}

/** Drag state: which app is being dragged and which category drop target is hovered. */
export const drag = reactive({ appID: '', over: '' });

export function libraryRows(): App[] {
    return filterLibrary(shell.apps, shell.filter, shell.libraryQuery, shell.sort);
}
export function filterRows(): { browsing: FilterRow[]; categories: FilterRow[] } {
    const active = filterKey(shell.filter);
    const count = (f: LibraryFilter): number => filterLibrary(shell.apps, f, '', 'name').length;
    const browsing: FilterRow[] = [
        { key: 'all', label: '全部应用', icon: 'grid', count: shell.apps.length, category: false },
        { key: 'recent', label: '最近使用', icon: 'clock', count: count({ kind: 'recent' }), category: false },
        { key: 'suggested', label: '建议更新', icon: 'update', count: count({ kind: 'suggested' }), category: false }
    ];
    return {
        browsing: browsing.map((row) => ({ ...row, tone: active === row.key ? 'active' : '' })),
        categories: categoryNames().map((name) => ({
            key: 'category:' + name,
            label: name,
            count: count({ kind: 'category', name }),
            category: true,
            tone: active === 'category:' + name ? 'active' : ''
        }))
    };
}
export function categoryTone(name: string): string {
    let hash = 0;
    for (const character of name) hash = (hash * 37 + character.codePointAt(0)!) % 360;
    return 'hsl(' + hash + ' 26% 52%)';
}
export function selectFilter(key: string): void {
    shell.filter = parseFilter(key);
}
export function selectApp(id: string): void {
    shell.librarySelected = id;
}
export function moveLibrarySelection(step: number): void {
    const rows = libraryRows();
    if (!rows.length) return;
    const index = rows.findIndex((app) => app.uuid === shell.librarySelected);
    const next = rows[Math.max(0, Math.min(rows.length - 1, (index < 0 ? 0 : index) + step))];
    shell.librarySelected = next.uuid;
}
export function goBack(): void {
    shell.commandQuery = '';
    setMode('command');
}

/* ---------- drag and drop ---------- */
export function startDrag(id: string): void {
    drag.appID = id;
}
export function endDrag(): void {
    drag.appID = '';
    drag.over = '';
}
function dragKey(event: DragEvent): string {
    // 以拖拽数据为准：没有 dragstart 的外部拖放不能沿用上一次的内部拖拽状态。
    return event.dataTransfer?.getData('text/plain') || drag.appID || '';
}
export function dragOverCategory(event: DragEvent, key: string): void {
    if (!drag.appID) return;
    event.preventDefault();
    drag.over = key;
}
export function dragLeaveCategory(key: string): void {
    if (drag.over === key) drag.over = '';
}
export async function dropOnCategory(event: DragEvent, name: string): Promise<void> {
    event.preventDefault();
    const id = dragKey(event);
    drag.appID = '';
    drag.over = '';
    if (id) await changeCategory(id, name);
}
export async function dropOnNewCategory(event: DragEvent): Promise<void> {
    event.preventDefault();
    const id = dragKey(event);
    drag.appID = '';
    drag.over = '';
    if (id) openCategoryDialog(id);
}
