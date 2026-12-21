import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_PLAYERS = [
  // India (IND)
  { name: "Rohit Sharma", team: "IND", role: "batter" },
  { name: "Virat Kohli", team: "IND", role: "batter" },
  { name: "Suryakumar Yadav", team: "IND", role: "batter" },
  { name: "Rishabh Pant", team: "IND", role: "wicketkeeper" },
  { name: "Hardik Pandya", team: "IND", role: "allrounder" },
  { name: "Ravindra Jadeja", team: "IND", role: "allrounder" },
  { name: "Jasprit Bumrah", team: "IND", role: "bowler" },
  { name: "Arshdeep Singh", team: "IND", role: "bowler" },

  // Australia (AUS)
  { name: "Travis Head", team: "AUS", role: "batter" },
  { name: "Mitchell Marsh", team: "AUS", role: "allrounder" },
  { name: "Glenn Maxwell", team: "AUS", role: "allrounder" },
  { name: "Marcus Stoinis", team: "AUS", role: "allrounder" },
  { name: "Josh Inglis", team: "AUS", role: "wicketkeeper" },
  { name: "Pat Cummins", team: "AUS", role: "bowler" },
  { name: "Mitchell Starc", team: "AUS", role: "bowler" },
  { name: "Adam Zampa", team: "AUS", role: "bowler" },
];

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
  const fanPasswordHash = await bcrypt.hash("Fan@123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@krikbuzz.live" },
    update: {
      name: "Admin",
      role: "admin",
      passwordHash: adminPasswordHash,
    },
    create: {
      email: "admin@krikbuzz.live",
      passwordHash: adminPasswordHash,
      name: "Admin",
      role: "admin",
    },
  });

  const fan = await prisma.user.upsert({
    where: { email: "fan@krikbuzz.live" },
    update: {
      name: "Demo Fan",
      role: "fan",
      passwordHash: fanPasswordHash,
    },
    create: {
      email: "fan@krikbuzz.live",
      passwordHash: fanPasswordHash,
      name: "Demo Fan",
      role: "fan",
    },
  });

  const match = await prisma.match.upsert({
    where: { id: "demo" },
    update: {
      title: "India vs Australia — Live Demo",
      teamA: "IND",
      teamB: "AUS",
      format: "T20",
      status: "live",
    },
    create: {
      id: "demo",
      title: "India vs Australia — Live Demo",
      teamA: "IND",
      teamB: "AUS",
      format: "T20",
      status: "live",
    },
  });

  await prisma.player.deleteMany({
    where: { matchId: match.id },
  });

  await prisma.player.createMany({
    data: DEMO_PLAYERS.map((player) => ({
      ...player,
      matchId: match.id,
    })),
  });

  console.log(
    `Seeded users (${admin.email}, ${fan.email}), match "${match.id}", and ${DEMO_PLAYERS.length} players.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
