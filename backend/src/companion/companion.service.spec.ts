import { describe, expect, it } from 'vitest';
import { User } from '../users/user.entity.js';
import { CompanionService } from './companion.service.js';
import { Companion } from './companion.entity.js';
import { STARTER_STARS } from './companion.catalog.js';

/** A tiny in-memory stand-in for the database, just enough for what CompanionService asks of it. */
function fakeDatabase(startStars = 0) {
  const users: any[] = [{ id: 1, stars: startStars, starMinutes: 0 }];
  const companions: any[] = [];
  const items: any[] = [];
  const table = (entity: unknown) => (entity === User ? users : entity === Companion ? companions : items);
  const matches = (row: any, where: Record<string, unknown>) => Object.entries(where).every(([key, value]) => row[key] === value);
  let nextId = 1;

  const db: any = {
    users,
    companions,
    items,
    manager: undefined,
    transaction: async (work: (manager: unknown) => unknown) => work(db),
    findOne: async (entity: unknown, options: { where: Record<string, unknown> }) => table(entity).find((row) => matches(row, options.where)) ?? null,
    find: async (entity: unknown, options: { where: Record<string, unknown> }) => table(entity).filter((row) => matches(row, options.where)),
    exists: async (entity: unknown, options: { where: Record<string, unknown> }) => table(entity).some((row) => matches(row, options.where)),
    insert: async (entity: unknown, values: Record<string, unknown>) => {
      const defaults = entity === Companion ? { fullness: 100, fullnessAt: new Date(), outfit: {}, petKind: null, petName: null, petFullness: 100, petFullnessAt: new Date() } : {};
      table(entity).push({ id: nextId++, ...defaults, ...values });
    },
    update: async (entity: unknown, where: Record<string, unknown>, values: Record<string, unknown>) => {
      for (const row of table(entity)) if (matches(row, where)) Object.assign(row, values);
    },
    delete: async (entity: unknown, where: Record<string, unknown>) => {
      const rows = table(entity);
      for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i], where)) rows.splice(i, 1);
    },
    increment: async (entity: unknown, where: Record<string, unknown>, column: string, by: number) => {
      for (const row of table(entity)) if (matches(row, where)) row[column] += by;
    },
    // Only the "take stars off if there are enough" statement is ever built this way.
    createQueryBuilder: () => {
      const params: Record<string, number> = {};
      const builder: any = {
        update: () => builder,
        set: () => builder,
        where: (_sql: string, values: Record<string, number>) => (Object.assign(params, values), builder),
        setParameter: (key: string, value: number) => ((params[key] = value), builder),
        execute: async () => {
          const user = users.find((u) => u.id === params.id);
          if (!user || user.stars < params.cost) return { affected: 0 };
          user.stars -= params.cost;
          return { affected: 1 };
        },
      };
      return builder;
    },
  };
  db.manager = db;
  return db;
}

const setup = async (startStars = 0) => {
  const db = fakeDatabase(startStars);
  const service = new CompanionService(db as never);
  return { db, service };
};
const withCharacter = async (startStars = 0) => {
  const made = await setup(startStars);
  await made.service.create(1, { preset: 'girl1', name: 'Lan' });
  return made;
};

describe('create', () => {
  it('gives the character, a few starter stars and a couple of apples', async () => {
    const { service } = await setup();
    const state = await service.create(1, { preset: 'boy2', name: 'Khoa' });
    expect(state.character).toMatchObject({ preset: 'boy2', name: 'Khoa', fullness: 100, mood: 'happy' });
    expect(state.stars).toBe(STARTER_STARS);
    expect(state.inventory).toEqual({ food_apple: 2 });
    expect(state.pet).toBeNull();
  });

  it('refuses a second character, and does not hand out the gift twice', async () => {
    const { service } = await withCharacter();
    await expect(service.create(1, { preset: 'boy1', name: 'Again' })).rejects.toThrow('đã có nhân vật');
    expect((await service.getState(1)).stars).toBe(STARTER_STARS);
  });

  it('reports no character before one is made', async () => {
    const { service } = await setup();
    expect((await service.getState(1)).character).toBeNull();
  });
});

describe('buy', () => {
  it('needs a character first', async () => {
    const { service } = await setup(50);
    await expect(service.buy(1, { itemId: 'hat_beanie' })).rejects.toThrow('tạo nhân vật');
  });

  it('refuses what the learner cannot afford and leaves the stars alone', async () => {
    const { service } = await withCharacter(); // 5 stars
    await expect(service.buy(1, { itemId: 'hat_crown' })).rejects.toThrow('chưa đủ sao');
    const state = await service.getState(1);
    expect(state.stars).toBe(STARTER_STARS);
    expect(state.inventory.hat_crown).toBeUndefined();
  });

  it('sells clothes when there are stars, but only one of each', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 30;
    const state = await service.buy(1, { itemId: 'hat_beanie' });
    expect(state.stars).toBe(24);
    expect(state.inventory.hat_beanie).toBe(1);
    await expect(service.buy(1, { itemId: 'hat_beanie' })).rejects.toThrow('đã có món này');
    expect((await service.getState(1)).stars).toBe(24);
  });

  it('stacks food and charges for every portion', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 10;
    const state = await service.buy(1, { itemId: 'food_apple', qty: 4 });
    expect(state.stars).toBe(6);
    expect(state.inventory.food_apple).toBe(6); // 2 from the gift + 4
  });

  it('rejects things that are not in the shop', async () => {
    const { service } = await withCharacter();
    await expect(service.buy(1, { itemId: 'sword_of_a_thousand_truths' })).rejects.toThrow('không có trong cửa hàng');
  });
});

describe('adoptPet', () => {
  it('buys one pet and starts it full', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 25;
    const state = await service.adoptPet(1, { kind: 'cat', name: 'Mướp' });
    expect(state.stars).toBe(5);
    expect(state.pet).toMatchObject({ kind: 'cat', name: 'Mướp', fullness: 100, mood: 'happy' });
  });

  it('does not sell a second pet, and does not take stars for it', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 60;
    await service.adoptPet(1, { kind: 'cat', name: 'Mướp' });
    await expect(service.adoptPet(1, { kind: 'dog', name: 'Vàng' })).rejects.toThrow('đã có thú cưng');
    expect((await service.getState(1)).stars).toBe(40);
  });

  it('refuses when short of stars, and unknown kinds', async () => {
    const { service } = await withCharacter();
    await expect(service.adoptPet(1, { kind: 'penguin', name: 'Cụt' })).rejects.toThrow('chưa đủ sao');
    await expect(service.adoptPet(1, { kind: 'dragon', name: 'Rồng' })).rejects.toThrow('không có');
  });
});

describe('equip', () => {
  it('only wears clothes that are owned and fit the slot', async () => {
    const { service, db } = await withCharacter();
    await expect(service.equip(1, { slot: 'hat', itemId: 'hat_beanie' })).rejects.toThrow('chưa mua');
    db.users[0].stars = 30;
    await service.buy(1, { itemId: 'hat_beanie' });
    await expect(service.equip(1, { slot: 'top', itemId: 'hat_beanie' })).rejects.toThrow('không mặc được');
    const state = await service.equip(1, { slot: 'hat', itemId: 'hat_beanie' });
    expect(state.character?.outfit).toEqual({ hat: 'hat_beanie' });
  });

  it('takes a slot off when no item is given', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 30;
    await service.buy(1, { itemId: 'acc_glasses' });
    await service.equip(1, { slot: 'accessory', itemId: 'acc_glasses' });
    const state = await service.equip(1, { slot: 'accessory', itemId: null });
    expect(state.character?.outfit).toEqual({});
  });
});

describe('feed', () => {
  const hungry = (db: any, fullness: number) => {
    db.companions[0].fullness = fullness;
    db.companions[0].fullnessAt = new Date();
  };

  it('uses up a meal and fills the character', async () => {
    const { service, db } = await withCharacter();
    hungry(db, 40);
    const state = await service.feed(1, { target: 'character', foodId: 'food_apple' });
    expect(state.character?.fullness).toBe(55);
    expect(state.inventory.food_apple).toBe(1);
  });

  it('removes the food from the bag when the last one is eaten', async () => {
    const { service, db } = await withCharacter();
    hungry(db, 10);
    await service.feed(1, { target: 'character', foodId: 'food_apple' });
    const state = await service.feed(1, { target: 'character', foodId: 'food_apple' });
    expect(state.inventory.food_apple).toBeUndefined();
  });

  it('does not waste food on someone who is already full', async () => {
    const { service } = await withCharacter();
    await expect(service.feed(1, { target: 'character', foodId: 'food_apple' })).rejects.toThrow('đã no');
    expect((await service.getState(1)).inventory.food_apple).toBe(2);
  });

  it('never goes over full', async () => {
    const { service, db } = await withCharacter();
    hungry(db, 95);
    const state = await service.feed(1, { target: 'character', foodId: 'food_apple' });
    expect(state.character?.fullness).toBe(100);
  });

  it('needs the food in the bag', async () => {
    const { service, db } = await withCharacter();
    hungry(db, 10);
    await expect(service.feed(1, { target: 'character', foodId: 'food_ramen' })).rejects.toThrow('chưa có món này');
  });

  it('keeps pet food for pets and people food for people', async () => {
    const { service, db } = await withCharacter();
    hungry(db, 10);
    await expect(service.feed(1, { target: 'pet', foodId: 'food_apple' })).rejects.toThrow('không dành cho thú cưng');
    await expect(service.feed(1, { target: 'character', foodId: 'pet_kibble' })).rejects.toThrow('không dành cho nhân vật');
  });

  it('cannot feed a pet that does not exist', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 10;
    await service.buy(1, { itemId: 'pet_kibble', qty: 2 });
    await expect(service.feed(1, { target: 'pet', foodId: 'pet_kibble' })).rejects.toThrow('chưa có thú cưng');
  });

  it('feeds the pet when there is one, and hunger shows as a sad mood', async () => {
    const { service, db } = await withCharacter();
    db.users[0].stars = 40;
    await service.adoptPet(1, { kind: 'rabbit', name: 'Bông' });
    await service.buy(1, { itemId: 'pet_fish' });
    db.companions[0].petFullness = 10;
    db.companions[0].petFullnessAt = new Date();
    expect((await service.getState(1)).pet?.mood).toBe('hungry');
    const state = await service.feed(1, { target: 'pet', foodId: 'pet_fish' });
    expect(state.pet?.fullness).toBe(65);
    expect(state.pet?.mood).toBe('happy');
  });

  it('gets hungrier as time passes, with no timer running', async () => {
    const { service, db } = await withCharacter();
    db.companions[0].fullness = 100;
    db.companions[0].fullnessAt = new Date(Date.now() - 10 * 3_600_000);
    const state = await service.getState(1);
    expect(state.character?.fullness).toBe(70);
  });
});

describe('rename', () => {
  it('renames the character and, once there is one, the pet', async () => {
    const { service, db } = await withCharacter();
    expect((await service.rename(1, { target: 'character', name: 'Hà' })).character?.name).toBe('Hà');
    await expect(service.rename(1, { target: 'pet', name: 'X' })).rejects.toThrow('chưa có thú cưng');
    db.users[0].stars = 25;
    await service.adoptPet(1, { kind: 'dog', name: 'Vàng' });
    expect((await service.rename(1, { target: 'pet', name: 'Đốm' })).pet?.name).toBe('Đốm');
  });
});
