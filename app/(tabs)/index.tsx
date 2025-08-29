import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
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

// Generaciones oficiales de la PokeAPI (1..9)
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

  // Lista completa de species (nombres) para la región seleccionada
  const [allSpecies, setAllSpecies] = useState<SpeciesEntry[]>([]);
  // Tarjetas mostradas (detalles ya fetcheados)
  const [displayed, setDisplayed] = useState<PokemonCard[]>([]);
  // Estados de UI
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Búsqueda
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Lista de nombres que realmente se usarán (normal o filtrada por búsqueda)
  const effectiveSpecies = useMemo(() => {
    if (!search) return allSpecies;
    const s = search.trim().toLowerCase();
    return allSpecies.filter((sp) => sp.name.toLowerCase().includes(s));
  }, [allSpecies, search]);

  const hasMore = displayed.length < effectiveSpecies.length;

  useEffect(() => {
    // Cuando cambia la región: resetea todo y trae species de la generación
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

        // `pokemon_species` trae nombres de la región
        // Ordenaremos por id real (al mostrar) pero aquí guardamos el listado base
        setAllSpecies(json.pokemon_species as SpeciesEntry[]);

        // Cargar la primera página de detalles
        await loadPageDetails(json.pokemon_species as SpeciesEntry[], 1, "");
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingInitial(false);
      }
    };

    fetchRegionSpecies();
  }, [selectedRegion]);

  // Cargar más (normal o búsqueda)
  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      await loadPageDetails(effectiveSpecies, nextPage, search);
      setPage(nextPage);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMore(false);
    }
  };

  // Cuando cambia el texto de búsqueda, reseteamos paginación y recargamos primera página
  const onSearchChange = async (text: string) => {
    setSearch(text);
    setPage(1);
    setDisplayed([]);
    setLoadingInitial(true);
    try {
      await loadPageDetails(
        text ? filterByText(allSpecies, text) : allSpecies,
        1,
        text
      );
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingInitial(false);
    }
  };

  // Helpers
  function filterByText(list: SpeciesEntry[], text: string) {
    const s = text.trim().toLowerCase();
    return list.filter((sp) => sp.name.toLowerCase().includes(s));
    }

  async function loadPageDetails(
    baseList: SpeciesEntry[],
    pageNumber: number,
    text: string
  ) {
    // Página de species (solo nombres)
    const start = (pageNumber - 1) * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, baseList.length);
    const slice = baseList.slice(start, end);

    // Fetch de detalles por nombre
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

    // Mantenemos orden por id dentro de lo mostrado
    const updated = pageNumber === 1 ? details : [...displayed, ...details];
    updated.sort((a, b) => a.id - b.id);
    setDisplayed(updated);
  }

  // UI
  return (
    <View style={styles.screen}>
      {/* Header fijo con selector horizontal y búsqueda */}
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
              onPress={() => {
                if (r.id !== selectedRegion.id) {
                  setSelectedRegion(r);
                }
              }}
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

      {/* Lista */}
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
            <View style={styles.card}>
              <Image source={{ uri: item.sprite }} style={styles.image} />
              <Text style={styles.name}>
                #{item.id} {item.name.toUpperCase()}
              </Text>
            </View>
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
  regionBar: {
    paddingVertical: 6,
    alignItems: "center",
  },
  regionButton: {
    backgroundColor: "#eee",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  regionButtonActive: {
    backgroundColor: "#E3350D",
  },
  regionText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "600",
  },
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

  loadingSplash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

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
});
