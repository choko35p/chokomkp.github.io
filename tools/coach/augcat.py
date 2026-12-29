# 增幅分五類（照說明的主要效果）：錢＝錢/經驗/重抽；戰＝直接加戰力；裝＝給裝備；棋＝給棋子；徽＝給徽章；隨＝隨機再給一個增幅
import json,re,pathlib
H=pathlib.Path(__file__).resolve().parents[2]; W={a["id"]:a for a in reversed(json.loads((H/"site/data/s19/wiki.json").read_text())["augments"])}
T={}
def c(k,s):
    for x in s.split(): T[x]=k
c('錢','AllThatShimmers AllThatShimmers+ CheatCode CheatCodeGold CheatCodePrismatic CommerceCore Epoch EpochPlus RollingForDays MagicRoll SlightlyMagicRoll TradeSector TradeSectorPlus AdvancedLoan AdvancedLoanPlus CallToChaos BonusGift BonusGiftPlus InvestedPlus InvestedPlusPlus CalculatedLoss GainGold TimeSkip MaxBuild Royalties EpicRolldown ClutteredMind Slammin SlamminPlus BundleOShrooms FeelingLucky ExpectedUnexpectedness MoneyHungry_NotBroken MoneyHungryPlus PrismaticTicket Kingslayer CritQuintessence Pinata PatientStudy MoneyMonsoon PatienceIsAVirtue YoungAndWildAndFree 19_PyramidScheme CapitalGainsI CapitalGainsII KnowledgeDownload SilverSpoon ThreeFourTime FourFourTime QuickStreaks LevelUp UpwardMobility LateGameSpecialist SoloLeveling HardBargain ClearMind LateGameScaling HedgeFund GoodForSomethingI ShoppingSpree SpeedyDoubleKill InvestmentStrategy InvestmentStrategyI Steamroll Hustler GoldenEgg CraftedCrafting CalledShot CognitiveTax CognitiveTaxPlus LoadedDice ExplosiveGrowth ExplosiveGrowthPlus GoingLong MaliciousMonetization Choreographer19_DanceParty Oceansong19_EconAugment Renegade19_HighRolling Glitterbomb19_RerollExe Augment19_Manager_ManagementTrack Augment19_Manager_ManagementTrackPlus')
c('裝','BigGrabBag SmallGrabBag PortableForge ExclusiveCustomization NestingAnvils NestingAnvilsPlus PromisedProtection RadiantRelic GoldenGamble GoldenGamblePlus GoldenGamblePlusPlus SalvageBin SalvageBinPlus PandorasItemsI PandorasItemsIIMinus PandorasItemsIIPlus PandorasItemsIIPlusPlus PandorasItemsIII Staffsmith StaffSmith1 Swordsmith SwordSmith1 BeltSmith2 BeltSmith1 Replication SwordOverflow WandOverflow BeltOverflow OneBuffTwoBuff MarksmanApprentice FighterApprentice CasterApprentice TankApprentice WorldTour ArmedAndGenerous LatentForge FlowingTears BackupBows BandOfThieves BandOfThievesII BandOfThievesIIPlus BandOfThievesIIPlusPlus LuckyGloves LuckyGlovesPlus UrfsGrabBag SeraphimsStaff Min_Max WovenMagic HeartOfSteel CarveAPath TheGoldenDragon ShimmerscaleEssence InfinityProtection CaretakersFavor StatsOnStats StatsOnStatsII ExtraBuckles ArmorStand LivingForge IronAssets ForgedInStrength ChaliceOfPowerAugment RadiantRascal BuriedTreasuresIII ItemGrabBag DeadlierBlades DeadlierCaps RanduinsOmenAugment ZekesHeraldAugment ComponentQuest Retribution SoloPlate SpiritOfRedemption SweetTreats URF CookingPot Swiftstriker19_DeathByAThousandCuts')
c('棋','DuoQueue GoodFOURtune HeroicGrabBag HeroicGrabBagPlus HeroicGrabBagPlusPlus BoosterPack BoosterPackPlus BoosterPackPlusPlus ChampDelivery ChampDeliveryPlus ChampDeliveryPlusPlus ChampionAirdrop ThreeStepsAhead MissedConnections CognitiveOverload TeamBuilding BirthdayReunion ConstructACompanion ReunionShowI ReunionShowII CaretakersAlly PandorasBench Warpath KickStart Cloning OneTwosThree OneTwoFive WorththeWait WorththeWaitII Pilfer LuxurySubscription Expedition PandorasBox SliceOfLife BoosterBox FutureFocused BirthdayPresent Recombobulator ForgeAFriend 18_WeightTheWorth BuildABud DuplicatorDeal KDA19_StarPower 19_AimHigh')
c('徽','SpreadingRoots SpreadingRootsPlus BranchingOut BranchingOutPlus TheTraitTree TheTraitTreePlus FrontlineFoundation BacklineBlueprint Flexible StarOfTheShow TraitLadder TacticiansKitchen WeStickTogether LegionOfThrees')
c('隨','SilverDestiny SilverDestinyPlus SilverDestinyPlusPlus GoldDestiny GoldDestinyPlus PrismaticDestiny PrismaticDestinyPlus VIPAccess VIPAccessPlus VIPAccessPlusPlus VIPAccessII VIPAccessIIPlus AugmentedPower')
def cat(i):
    i=i.split('@')[0]; k=i[3:] if i.startswith('DA_') else i
    if k in T: return T[k]
    if re.search('Circlet|Crown|PrismaticTour',k) and k!='CursedCrown': return '徽'
    return '戰'
name=lambda i:(W.get(i.split('@')[0]) or {}).get('name',i)
def rnd(seq):
    """由左到右的增幅代號 → [(代號, 第幾次選 0～2, 是不是送的)]：命運、盲盒、超級重整裝置後面那個是它送的"""
    out=[];st=0;give=False
    for i in seq:
        if give and len(seq)>3: out.append((i,st-1,1)); give=False; continue
        out.append((i,min(st,2),int(st>2))); st+=1; give=(cat(i)=='隨' and 'AugmentedPower' not in i) or 'PandorasBox' in i
    return out
def kinds(R):
    """每次選的實際效果：選到送增幅的，看送了什麼"""
    k={}
    for i,s,g in R:
        if g: k[s]=cat(i) if k.get(s) in(None,'隨') else k[s]
        else: k[s]=cat(i)
    return [k.get(s) for s in(0,1,2)]
