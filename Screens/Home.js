import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import ProductCard from "../Components/ProductCard";
import ListHeader from "../Components/ListHeader";
import { useEffect, useState } from "react";
import { ProductService } from "../Service/ProductService";
import ErrorMessage from "../Components/ErrorMessage";
import { SafeAreaView } from "react-native-safe-area-context";
import AIArchitectWidget from "../AI-ChatBot/widget";
import { useNavigation } from "@react-navigation/native";
import HomeHeader from "../Components/HomeHeader";


const Home=()=>{

    const navigation = useNavigation();

    const [designArr, setDesignArr]= useState([]);
    const [loading, setLoading]= useState(true);
    const [searchText, setSearchText] = useState('');

    const[page, setPage] = useState(0);
    const[loadingMore, setLoadingMore] = useState(false);
    const[hasMore, setHasMore] = useState(true);

    const fetchDesigns = async (pageNum = 0) => {
        if(pageNum === 0){
            setLoading(true);
        }else{
            setLoadingMore(true);
        }

        try{
            const response = await ProductService.getAllDesigns(pageNum, 20);
            const newDesigns = response.content ?? response; // Handle case where response might not have 'content'

            setDesignArr(prev => pageNum === 0 ? newDesigns : [...prev, ...newDesigns]);
            setHasMore(!response.last); // Assuming the API returns a 'last' property to indicate if there are more pages
            setPage(pageNum);
        } catch (e) {
            console.error("Error fetching designs: ", e.message);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }

    useEffect(()=>{
        fetchDesigns(0);
    }, []);

    const loadMoreDesigns = () => {
        if(!loading && !loadingMore && hasMore){
            fetchDesigns(page+1);
        }
    }

    const filteredDesigns = designArr.filter( item => 
        item.designType === 'Residential' 
            ? (item.designCategory?.toLowerCase().includes(searchText.trim().toLowerCase()))
            : (item.designType?.toLowerCase().includes(searchText.trim().toLowerCase()))
    );

    return (
        <SafeAreaView edges={[]} style={{flex: 1, backgroundColor: '#1A3A5C'}}>
            <View style={{flex:1, backgroundColor: '#F8F9FB'}}>
                <HomeHeader query={searchText} onChangeQuery={setSearchText}/>
                <FlatList 
                    data={filteredDesigns}
                    renderItem={({item})=>(<ProductCard item ={item}/>)}
                    ListHeaderComponent={<ListHeader/>}
                    keyExtractor={(item)=> String(item.id)}
                    numColumns={2}
                    contentContainerStyle={{padding: 8, backgroundColor: '#F8F9FB'}}
                    showsVerticalScrollIndicator={false}
                    onEndReached={loadMoreDesigns}
                    onEndReachedThreshold={0.5}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    ListFooterComponent={loadingMore ? <ActivityIndicator size='small' style={{paddingVertical: 16}}/> : null}
                    ListEmptyComponent={loading? <ActivityIndicator size='large' style={styles.activityIndicator}/> :<ErrorMessage textMessage= 'No product found. Please try again'/>}
                />
                <AIArchitectWidget
                    onProceedToPayment={({ sessionId }) =>
                        navigation.navigate('AiPlanOrder', { sessionId })
                    }
                />
            </View>
        </SafeAreaView>
    );
};

const styles= StyleSheet.create({
    activityIndicator:{
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1
    },
});

export default Home;