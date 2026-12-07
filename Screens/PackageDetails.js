import { ScrollView, StyleSheet, Text, View, TouchableOpacity } from "react-native";
import PackageBox from "../Components/PackageBox";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useEffect, useState } from "react";
import { ProductService } from "../Service/ProductService";
import { useNavigation } from "@react-navigation/native";
import { getAuthData } from "../utils/authStorage";
import { CartService } from "../Service/CartService";
import { SafeAreaView } from "react-native-safe-area-context";
import { PackageService } from "../Service/PackageService";
import Toast from "react-native-toast-message";

const colors = ['#1A3A5C', '#2563EB', '#7C3AED', '#D4A017'];

const PackageDetails=({ route })=>{

    const[product, setProduct]= useState(null);
    const[selectedPackage, setSelectedPackage]= useState(null);
    const[error, setError] = useState(null);
    const[isDisabled, setIsDisabled] = useState(false);
    const[packages, setPackages] = useState([]);

    const navigation= useNavigation();

    const { itemId }= route.params;

    const fetchProductById = async (itemId)=>{
        try{
            const design = await ProductService.getDesignById(itemId);
            setProduct(design);
        }catch(e){
            console.log("Error fetching designs"+ e.message);
            setError('Failed to fetch design');
        }
    };

    const fetchPackages = async () => {
        try{
            const packages = await PackageService.getAllPackages();
            packages.sort((a,b) => a.packageAmount - b.packageAmount);
            setPackages(packages);
        }catch(e){
            console.log("Error fetching packages: " + e.message);
            setError('Failed to load packages. Please try again.');
        }
    }


    useEffect(()=>{
        if(itemId){
            fetchProductById(itemId);
            fetchPackages();
        }
    }, [itemId]);

    useEffect(()=>{
        if(packages.length > 0){
            setSelectedPackage(packages[0]);
        }
    }, [packages]);

    const formatPrice=(price)=>{
        return price.toLocaleString('en-IN');
    };

    const addToCart = async () => {
        if(isDisabled) return;
        setIsDisabled(true);

        try{
            const authData = await getAuthData();

            if(!authData?.userId){
                setError('User id not found. Please login again.');
                return;
            }

            const cartItem = {
                userId: authData?.userId,
                design: product,
                packageName: selectedPackage.name,
                totalAmount: product.builtUpArea * selectedPackage.packageAmount,
                totalInstallments: selectedPackage.noOfInstallments,
                added_at: new Date().toISOString(),
            };

            const response = await CartService.addItemToCart(cartItem);
            Toast.show({ type: 'success', text1: 'Success', text2: 'Item added to cart successfully.' });
            navigation.navigate('BottomTab', {screen: 'Cart'});

        }catch(error){
            alert(error.message || 'Failed to add to cart');
        }finally{
            setIsDisabled(false); // always resets, regardless of outcome
        }
    };

    if(error){
        return (
            <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24}}>
                <Text style={styles.errorText}>{error}</Text>
            </View>
        )
    }

    if(!product || !selectedPackage){
        return (
            <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
                <Text>Loading...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView edges={[]} style={{flex: 1, backgroundColor: '#F8F9FB'}}>
            <ScrollView 
                showsVerticalScrollIndicator= {false}
                contentContainerStyle={{padding: 10}}>
                    <Text style={styles.headingText}>Choose Your Package </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                        {packages.map((pkg, index) => (
                            <PackageBox
                                key={pkg.id}
                                item={pkg}
                                color={colors[index % colors.length]}
                                isSelected={selectedPackage?.id === pkg.id}
                                onPress={() => setSelectedPackage(pkg)}
                            />
                        ))}
                    </View>
                    
                    <View style={styles.packageSummary}>
                        <Text style={styles.headingText}>Package Summary:</Text>
                        <View style={styles.detailComponent}>
                            <Text style={styles.fieldLabel}>Product:</Text>
                            <Text style={styles.fieldValue}>{ product.designType === 'Residential' ? product.designCategory : product.designType }</Text>
                        </View>
                        <View style={styles.detailComponent}>
                            <Text style={styles.fieldLabel}>Buit-up Area:</Text>
                            <Text style={styles.fieldValue}> {formatPrice(product.builtUpArea)} sq.ft.</Text>
                        </View>
                        <View style={styles.detailComponent}>
                            <Text style={styles.fieldLabel}>Package:</Text>
                            <Text style={styles.fieldValue}> {selectedPackage.name}</Text>
                        </View>
                        <View style={styles.detailComponent}>
                            <Text style={styles.fieldLabel}>Price:</Text>
                            <Text style={styles.fieldValue}> ₹ {selectedPackage.packageAmount} /sq.f.t</Text>
                        </View>
                        <View style={styles.line}/>
                        <View style={styles.detailComponent}>
                            <Text style={styles.fieldValue}>Total Price:</Text>
                            <Text style={styles.priceText}> ₹ {formatPrice(product.builtUpArea*selectedPackage.packageAmount)}</Text>
                        </View>
                        
                    </View>
                    
                    <View style={styles.bottomBtnsWrapper}>
                        <TouchableOpacity 
                            onPress={()=> navigation.navigate('BottomTab', {screen: 'Cart'})}
                            style={styles.cardBox}>
                            <MaterialCommunityIcons
                                name="cart-plus"
                                size={24}
                                color='#000'>

                            </MaterialCommunityIcons>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={styles.customBtn} 
                            onPress={addToCart}
                            disabled={isDisabled}>
                            <Text style={styles.btnText}>Add To Cart</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
        </SafeAreaView>
    );
};

const styles= StyleSheet.create({
    packageCotainer:{
        flexDirection: 'row',
        alignItems: 'center',
    },

    packageSummary:{
        width: '100%',
        backgroundColor: '#FFFFFF',
        padding: 10,
        marginTop: 10,
        alignSelf: 'center',
        borderRadius: 15,
        borderWidth: 1,
        borderColor: '#E2E8F0'
    },

    detailComponent:{
        flexDirection: 'row',
        justifyContent: 'space-between',
        margin: 10
    },

    fieldLabel:{
        color: '#6B7A99',
        fontSize: 14,
        fontWeight: '400',
    },

    fieldValue:{
        color: '#1A2233',
        fontSize: 14,
        fontWeight: '500',
    },

    priceText:{
        fontSize: 14,
        fontWeight: '500',
        color: '#D4A017',
    },

    headingText:{
        fontSize: 16,
        fontWeight: '500',
        color: '#1A2233',
        alignSelf: 'flex-start',
        margin: 10
    },

    line:{
        width:'100%',
        height: 1,
        backgroundColor: '#E2E8F0',
        marginVertical: 10
    },

    customBtn:{
        width: '80%',
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        margin: 10
    },

    btnText:{
        fontSize: 16,
        fontWeight: '600',
        color: '#1A2233'
    },

    bottomBtnsWrapper:{
        width: '100%',
        height: 60,
        borderRadius: 10,
        alignSelf: 'center',
        flexDirection: 'row',
        gap: 10,
        margin: 10,
    },

    cardBox:{
        width: 50,
        height: 50,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0'
    },

    errorText:{
        marginTop: 20, 
        alignItems: 'center',
        color: 'red',
        fontSize: 20,
    },

});

export default PackageDetails;