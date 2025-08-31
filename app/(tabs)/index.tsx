import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type SpeciesEntry = { name: string; url: string };
type PokemonCard = { id: number; name: string; sprite: string };

type Region = { id: number; name: string };

const REGIONS: Region[] = [
  { id: 1, name: "Kanto" },
  { id: 2, name: "Johto" },
  { id: 3, name: "Hoenn" },
  { id: 4, name: "Sinnoh" },
  { id: 5, name: "Unova" },
  { id: 6, name: "Kalos" },
  { id: 7, name: "Alola" },
  { id: 8, name: "Galar" },
  { id: 9, name: "Paldea" },
];


const PAGE_SIZE = 20;
const PLACEHOLDER =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/0.png";

export default function IndexScreen() {
  const [selectedRegion, setSelectedRegion] = useState<Region>(REGIONS[0]);
  const [allSpecies, setAllSpecies] = useState<SpeciesEntry[]>([]);
  const [displayed, setDisplayed] = useState<PokemonCard[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Modal de detalles
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPokemon, setSelectedPokemon] = useState<any>(null);

  const effectiveSpecies = useMemo(() => {
    if (!search) return allSpecies;
    const s = search.trim().toLowerCase();
    return allSpecies.filter((sp) => sp.name.toLowerCase().includes(s));
  }, [allSpecies, search]);

  const hasMore = displayed.length < effectiveSpecies.length;

  useEffect(() => {
    const fetchRegionSpecies = async () => {
      setLoadingInitial(true);
      setDisplayed([]);
      setAllSpecies([]);
      setSearch("");
      setPage(1);

      try {
        const res = await fetch(
          `https://pokeapi.co/api/v2/generation/${selectedRegion.id}`
        );
        const json = await res.json();

        let speciesList: SpeciesEntry[] = json.pokemon_species;

        // Ordenar por ID real
        speciesList.sort((a: SpeciesEntry, b: SpeciesEntry) => {
          const idA = Number(a.url.split("/").slice(-2, -1)[0]);
          const idB = Number(b.url.split("/").slice(-2, -1)[0]);
          return idA - idB;
        });

        // ✅ Limitar a 20 Pokémon solo en Alola (7) y Paldea (9)
        if (selectedRegion.id === 7 || selectedRegion.id === 9) {
          speciesList = speciesList.slice(0, 20);
        }

        setAllSpecies(speciesList);

        await loadPageDetails(speciesList, 1);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingInitial(false);
      }
    };

    fetchRegionSpecies();
  }, [selectedRegion]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      await loadPageDetails(effectiveSpecies, nextPage);
      setPage(nextPage);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMore(false);
    }
  };

  const onSearchChange = async (text: string) => {
    setSearch(text);
    setPage(1);
    setDisplayed([]);
    setLoadingInitial(true);
    try {
      const filtered = text ? filterByText(allSpecies, text) : allSpecies;
      await loadPageDetails(filtered, 1);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingInitial(false);
    }
  };

  function filterByText(list: SpeciesEntry[], text: string) {
    const s = text.trim().toLowerCase();
    return list.filter((sp) => sp.name.toLowerCase().includes(s));
  }

  async function loadPageDetails(baseList: SpeciesEntry[], pageNumber: number) {
    const start = (pageNumber - 1) * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, baseList.length);
    const slice = baseList.slice(start, end);

    const details = await Promise.all(
      slice.map(async (sp) => {
        const r = await fetch(`https://pokeapi.co/api/v2/pokemon/${sp.name}`);
        const d = await r.json();
        return {
          id: d.id,
          name: d.name,
          sprite: d?.sprites?.front_default || PLACEHOLDER,
        } as PokemonCard;
      })
    );

    const updated = pageNumber === 1 ? details : [...displayed, ...details];
    updated.sort((a, b) => a.id - b.id);
    setDisplayed(updated);
  }

  async function openPokemonDetail(name: string) {
    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${name}`);
      const data = await res.json();

      const speciesRes = await fetch(data.species.url);
      const speciesData = await speciesRes.json();

      const encountersRes = await fetch(
        `https://pokeapi.co/api/v2/pokemon/${name}/encounters`
      );
      const encountersData = await encountersRes.json();

      const description =
        speciesData.flavor_text_entries.find(
          (f: any) => f.language.name === "es"
        )?.flavor_text || "Sin descripción disponible.";

      const types = data.types.map((t: any) => t.type.name);

      const locations = encountersData.map(
        (loc: any) => loc.location_area.name
      );

      setSelectedPokemon({
        id: data.id,
        name: data.name,
        sprite: data.sprites.front_default,
        types,
        description,
        locations: locations.length > 0 ? locations : ["Desconocido"],
      });
      setModalVisible(true);
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Pokédex Nacional</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.regionBar}
        >
          {REGIONS.map((r) => (
            <TouchableOpacity
              key={r.id}
              style={[
                styles.regionButton,
                r.id === selectedRegion.id && styles.regionButtonActive,
              ]}
              onPress={() => setSelectedRegion(r)}
            >
              <Text
                style={[
                  styles.regionText,
                  r.id === selectedRegion.id && styles.regionTextActive,
                ]}
              >
                {r.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TextInput
          style={styles.search}
          placeholder="Buscar Pokémon en la región..."
          value={search}
          onChangeText={onSearchChange}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>

      {loadingInitial && displayed.length === 0 ? (
        <View style={styles.loadingSplash}>
          <ActivityIndicator size="large" />
          <Text style={{ marginTop: 8 }}>Cargando Pokémon...</Text>
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          columnWrapperStyle={{ gap: 8, paddingHorizontal: 8 }}
          contentContainerStyle={{ paddingBottom: 16 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => openPokemonDetail(item.name)}
            >
              <Image source={{ uri: item.sprite }} style={styles.image} />
              <Text style={styles.name}>
                #{item.id} {item.name.toUpperCase()}
              </Text>
            </TouchableOpacity>
          )}
          ListFooterComponent={
            hasMore ? (
              <TouchableOpacity
                onPress={loadMore}
                style={styles.loadMoreButton}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.loadMoreText}>Cargar más</Text>
                )}
              </TouchableOpacity>
            ) : (
              <View style={{ padding: 8 }} />
            )
          }
        />
      )}

      {/* Modal de detalles */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedPokemon && (
              <>
                <Image
                  source={{ uri: selectedPokemon.sprite }}
                  style={{ width: 100, height: 100, alignSelf: "center" }}
                />
                <Text style={styles.modalTitle}>
                  #{selectedPokemon.id} {selectedPokemon.name.toUpperCase()}
                </Text>
                <Text style={styles.modalText}>
                  <Text style={{ fontWeight: "bold" }}>Tipos:</Text>{" "}
                  {selectedPokemon.types.join(", ")}
                </Text>
                <Text style={styles.modalText}>
                  <Text style={{ fontWeight: "bold" }}>Descripción:</Text>{" "}
                  {selectedPokemon.description}
                </Text>
                <Text style={styles.modalText}>
                  <Text style={{ fontWeight: "bold" }}>Lugares:</Text>{" "}
                  {selectedPokemon.locations.join(", ")}
                </Text>
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  style={styles.closeButton}
                >
                  <Text style={{ color: "#fff", fontWeight: "bold" }}>Cerrar</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f2f2f2" },
  header: {
    backgroundColor: "#fff",
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ddd",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#E3350D",
    textAlign: "center",
    marginBottom: 6,
  },
  regionBar: { paddingVertical: 6, alignItems: "center" },
  regionButton: {
    backgroundColor: "#eee",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  regionButtonActive: { backgroundColor: "#E3350D" },
  regionText: { fontSize: 14, color: "#333", fontWeight: "600" },
  regionTextActive: { color: "#fff" },
  search: {
    marginTop: 8,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  loadingSplash: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  image: { width: 84, height: 84, marginBottom: 6 },
  name: { fontSize: 13, fontWeight: "bold", color: "#333", textAlign: "center" },
  loadMoreButton: {
    marginTop: 10,
    marginHorizontal: 16,
    backgroundColor: "#E3350D",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  loadMoreText: { color: "#fff", fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    width: "85%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
    marginVertical: 8,
  },
  modalText: { fontSize: 14, marginVertical: 4, color: "#333" },
  closeButton: {
    marginTop: 12,
    backgroundColor: "#E3350D",
    padding: 10,
    borderRadius: 10,
    alignItems: "center",
  },
});
