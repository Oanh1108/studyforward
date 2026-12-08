import { myVocabApi } from '@/lib/myVocabApi';

const find = async (name: string) => (await myVocabApi.getFolders('en')).folders?.find((f) => f.name.trim().toLowerCase() === name.toLowerCase());

const finding = new Map<string, Promise<number>>();

/** The id of this English notebook folder, making it the first time. Words saved at the same moment make it once. */
export function folderNamed(name: string): Promise<number> {
  let wanted = finding.get(name);
  if (!wanted) {
    wanted = (async () => {
      const found = await find(name);
      if (found) return found.id;
      try {
        return (await myVocabApi.createFolder({ name, language: 'en' })).id;
      } catch (error) {
        const other = await find(name); // made meanwhile, in another tab
        if (other) return other.id;
        throw error;
      }
    })().finally(() => {
      // asked again next time: the folder may have been deleted since
      finding.delete(name);
    });
    finding.set(name, wanted);
  }
  return wanted;
}
