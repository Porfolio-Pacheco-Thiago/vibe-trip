import requests
import json
import os
import urllib.parse

DOCS_DIR = "/home/muribe/CursorProjects/VibeTripFront/scripts/img"
SCRIPTS_DIR = "/home/muribe/CursorProjects/VibeTripFront/scripts"
os.makedirs(DOCS_DIR, exist_ok=True)

# Map of logical names to Wikimedia filenames (or direct URLs)
IMAGE_SOURCES = {
    # Restaurants
    "bodegon_del_fuerte": "Tandil_-_Buenos_Aires_-_Argentina_-_Parque_Independencia_y_Lago_del_Fuerte.jpg", # Generic Tandil view as fallback
    "epoca_de_quesos": "Tandil_-_Buenos_Aires_-_Argentina_-_Parque_Independencia_y_Lago_del_Fuerte.jpg", # Generic Tandil view as fallback
    "pulperia_cacho": "Mercedes,_Pulpería_Cacho_Di_Catarina.jpg",
    "tierra_azafranes": "Tandil_-_Buenos_Aires_-_Argentina_-_Parque_Independencia_y_Lago_del_Fuerte.jpg", # Generic Tandil view as fallback
    "mundo_pizza": "Pizza_slice_icon.png", # Generic pizza if available, or just use a generic food one. Let's use a generic food one from Commons.
    "generic_food": "St._Louis_Pizza_at_Imo's_Pizza.jpg", # Generic pizza
    
    # Restaurants - New
    "siga_la_vaca": "Puerto_Madero_Buenos_Aires.jpg", # Using generic Puerto Madero view as fallback
    "sushi_koi": "Sushi_platter.jpg",
    "pancheria": "Pancho_(Argentine_Hot_Dog)_con_salsa_de_palta,_tomates_y_cebollas.jpg",
    "bar_aleman": "Masskrug.jpg",
    "casa_palanti": "Buenos_Aires_-_Palacio_Barolo_-_Hall_principal.jpg", # Casa Palanti is related to Palacio Barolo architect
    "rufino": "Asado_argentino.jpg", # Generic Asado/Steakhouse
    "nicky_harrison": "View_into_Speakeasy.jpg", # Speakeasy vibe
    "los_remanseros": "Restaurante_en_Palermo.jpg", # Generic restaurant
    "bodegon_del_fuerte": "Bife_de_chorizo.jpg", # Bodegon food
    "club_milanesa": "Milanesa_napolitana_(1).jpg",
    "patio_porteno": "San_Telmo_patio.jpg", # Representative

    # Tours - Buenos Aires
    "palermo": "Jardín_japonés_de_Buenos_Aires_-_3.JPG",
    "casa_rosada": "Casa_Rosada_buenos_aires.JPG",
    "jardin_japones": "Jardín_japonés_de_Buenos_Aires_-_3.JPG",
    "planetario": "Buenos_Aires_-_Planetario_Galileo_Galilei_-_HDR.jpg",
    "guerrin_tour": "Guerrin_-_Buenos_Aires.jpg",
    "teatro_colon": "Teatro_Colón_Buenos_Aires.jpg",
    "recoleta": "La_Recoleta_Cemetery_entrance.jpg",
    "obelisco": "Buenos_Aires_-_Obelisco.jpg",
    "caminito": "Caminito_-_La_Boca_-_Buenos_Aires.JPG",
    "san_telmo": "San_Telmo_Market.jpg", # Need to check if this exists, otherwise generic BA
    "puerto_madero": "Puente_de_la_Mujer_Puerto_Madero_Buenos_Aires.jpg", # Assuming this exists
    "congreso": "Congreso_Nacional_Buenos_Aires.jpg",
    "tigre": "Delta_del_Tigre_1.jpg",
    "rosedal": "Rosedal_de_Palermo_-_Buenos_Aires.jpg", # Assuming this exists or use Palermo
    
    # Tours - Tandil
    "fuerte_independencia": "CastilloMoriscoTandil-9marzo2013.JPG",
    "sierra_tigre": "Sierra_Del_Tigre_en_Tandil.jpg",
    "lago_fuerte": "Lago_del_fuerte_(Tandil).jpg",
    "calvario": "Calvario_tandil.jpg",
    "piedra_movediza": "Piedra_Movediza_de_Tandil.jpg",
    "cascada": "Cascada_Cifuentes,_salto_de_agua_del_río_Quequén_Salado.jpg",
    "picada": "Picada_criolla.JPG",

    # Tours - Mar del Plata
    "puerto_mdp": "Lobos_marinos_en_el_puerto_de_Mar_del_Plata.jpg",
    "cabo_corrientes": "CaboCorrientes.JPG",
    
    # Agencies (Generic)
    "agency_generic": "Bus-Logo.png", # Generic bus icon
    "travel_bus": "Bus-Logo.png", # Use same generic icon

    # Owners
    "profile": "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"
}

# Specific mapping based on the IDs found in the production API
ENTITY_MAPPING = {
    "restaurant": {
        "1": "siga_la_vaca",
        "2": "patio_porteno",
        "3": "pulperia_cacho",
        "4": "jardin_japones",
        "5": "club_milanesa",
        "6": "generic_food",
        "7": "rufino",
        "8": "los_remanseros",
        "9": "nicky_harrison",
        "10": "bodegon_del_fuerte",
        "11": "sushi_koi",
        "14": "pancheria",
        "16": "bar_aleman",
        "17": "casa_palanti"
    },
    "tour": {
        "1": "puerto_madero", # Tour por Puerto Madero
        "2": "rosedal", # El Rosedal and Secrets
        "3": "san_telmo", # Tour por San Telmo
        "4": "caminito", # Tour por la Boca
        "5": "caminito", # Tour por Caminito
        "6": "casa_rosada", # Tras los Muros de la Casa Rosada
        "7": "jardin_japones", # Tour Zen por el Jardín Japonés
        "8": "planetario", # Explorando el Universo
        "9": "obelisco", # Tour por el Obelisco
        "10": "sierra_tigre", # Sierras y Leyendas (Tandil)
        "11": "recoleta", # Tour por el Cementerio de la Recoleta
        "12": "guerrin_tour", # Tour al Corazón del Horno
        "13": "palermo", # Tour por Palermo
        "14": "teatro_colon", # Tour por el Teatro Colón
        "15": "picada", # Sabores Serranos (Tandil)
        "16": "puerto_mdp", # Recorrido Histórico por el Puerto (MdP)
        "17": "cabo_corrientes", # Caminata Costera por Cabo Corrientes (MdP)
        "18": "puerto_mdp", # Historia Viva del Puerto (MdP)
        "19": "guerrin_tour", # Salon presidencial
        "21": "tigre", # Paseo en bote Tigre
        "22": "congreso" # Visita Congreso
    },
    "tour_agency": {
        "1": "travel_bus",
        "3": "travel_bus",
        "5": "travel_bus",
        "7": "travel_bus",
        "8": "travel_bus",
        "9": "travel_bus",
        "10": "travel_bus"
    },
    "owner": {
        "1": "profile",
        "3": "profile",
        "4": "profile",
        "5": "profile",
        "7": "profile",
        "8": "profile"
    }
}

def get_direct_url(filename):
    if filename.startswith("http"):
        return filename
    # Use Special:FilePath
    encoded_name = urllib.parse.quote(filename)
    return f"https://commons.wikimedia.org/wiki/Special:FilePath/{encoded_name}"

def download_image(name, source):
    url = get_direct_url(source)
    ext = source.split('.')[-1] if not source.startswith("http") else source.split('.')[-1]
    if len(ext) > 4: ext = "jpg" # Fallback
    
    filename = f"{name}.{ext}"
    filepath = os.path.join(DOCS_DIR, filename)
    
    print(f"Downloading {name} from {url}...")
    try:
        # User-Agent is required for Wikimedia
        headers = {'User-Agent': 'VibeTripBot/1.0 (http://example.com/bot; bot@example.com)'}
        response = requests.get(url, headers=headers, stream=True, timeout=10)
        if response.status_code == 200:
            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(1024):
                    f.write(chunk)
            print(f"Saved to {filepath}")
            return filename
        else:
            print(f"Failed to download {name}: {response.status_code}")
            return None
    except Exception as e:
        print(f"Error downloading {name}: {e}")
        return None

def main():
    downloaded_files = {}
    
    # Download all base images
    for name, source in IMAGE_SOURCES.items():
        filename = download_image(name, source)
        if filename:
            downloaded_files[name] = filename

    # Create mapping
    mapping = []
    
    for entity_type, entities in ENTITY_MAPPING.items():
        for entity_id, img_key in entities.items():
            if img_key in downloaded_files:
                mapping.append({
                    "type": entity_type,
                    "id": entity_id,
                    "file_name": downloaded_files[img_key]
                })

    # Save mapping
    mapping_path = os.path.join(SCRIPTS_DIR, "image_mapping.json")
    with open(mapping_path, 'w') as f:
        json.dump(mapping, f, indent=2)
    print(f"Mapping saved to {mapping_path}")

if __name__ == "__main__":
    main()
