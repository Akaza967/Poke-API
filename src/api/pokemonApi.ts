const API_URL = "https.//pokeapi.co/api/v2/pokemon?limit=20";

export const getPokemons = async () => {
    try{
        const response = await fetch(API_URL);
        const data = await response.json();
        return data.results;
    } catch (error) {
        console.log("Error fetching Pokemoons",error);
        return [];
    } 
}